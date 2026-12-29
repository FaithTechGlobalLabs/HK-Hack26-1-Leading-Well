import Link from "next/link";
import { Tag } from "@openuidev/react-ui";
import { HeartHandshake, UserRound } from "lucide-react";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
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

const MONOGRAM_TONES = [
  "bg-[linear-gradient(135deg,oklch(0.606_0.25_292),oklch(0.62_0.24_330))] text-white shadow-[0_6px_16px_-6px_oklch(0.606_0.25_292/0.6)]",
  "bg-[linear-gradient(135deg,oklch(0.56_0.16_160),oklch(0.62_0.15_190))] text-white shadow-[0_6px_16px_-6px_oklch(0.56_0.16_160/0.55)]",
  "bg-[linear-gradient(135deg,oklch(0.66_0.16_65),oklch(0.66_0.16_35))] text-white shadow-[0_6px_16px_-6px_oklch(0.66_0.16_65/0.55)]",
  "bg-[linear-gradient(135deg,oklch(0.58_0.2_300),oklch(0.6_0.2_265))] text-white shadow-[0_6px_16px_-6px_oklch(0.58_0.2_300/0.55)]",
];

function initials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  return words
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
}

function toneFor(name: string) {
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return MONOGRAM_TONES[hash % MONOGRAM_TONES.length];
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
  const format = await getFormatter();
  const fmtDate = (iso: string) => format.dateTime(new Date(iso), { day: "numeric", month: "short", year: "numeric" });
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
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-4 py-6 sm:gap-6 sm:px-6 sm:py-8" data-testid="pastor-care-page">
      <PageMasthead
        title={t("title")}
        lede={t("subtitle")}
        icon={<HeartHandshake className="size-5" />}
        tone="bg-[linear-gradient(135deg,var(--primary)_0%,oklch(0.62_0.24_330)_100%)]"
        actions={
          <>
            <Link href="/pastor/scorecard" className={buttonVariants({ size: "sm", variant: "outline" })} data-testid="scorecard-link">
              {t("scorecardLink")}
            </Link>
            {data.church && (
              <div className="rounded-[8px] bg-card px-3 py-1.5 text-body ring-1 ring-rule">
                <p className="text-compact text-ink-soft">{data.church.name}</p>
                <p className="text-compact whitespace-nowrap">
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
          <h2 className="font-display text-heading font-semibold tracking-[-0.01em] text-ink">{t("earlyWarning")}</h2>
          <p className="mt-1 text-body text-ink-soft">{t("earlyWarningHint")}</p>
        </div>
        <div className="grid items-start gap-4 lg:grid-cols-2">
          {data.groups.length === 0 && <p className="text-body text-ink-soft">{t("noGroups")}</p>}
          {data.groups.map((item) => (
            <Card
              key={item.group.id}
              data-testid="group-brief"
              className={item.analysis.severity === "crisis" ? "bg-crisis-wash/30 ring-1 ring-crisis/25" : undefined}
            >
              <CardHeader className="p-5 pb-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-3">
                    <span
                      aria-hidden
                      className={`grid size-11 shrink-0 place-items-center rounded-[14px] font-display text-title font-semibold ${toneFor(item.group.name)}`}
                    >
                      {initials(item.group.name)}
                    </span>
                    <div className="min-w-0">
                      <CardTitle>{item.group.name}</CardTitle>
                      <CardDescription>{item.leaderName ?? t("leaderFallback")}</CardDescription>
                    </div>
                  </div>
                  <div data-testid={`severity-${item.group.id}`}>
                    <SeverityBadge severity={item.analysis.severity} />
                  </div>
                </div>
              </CardHeader>
              <CardContent className="flex flex-col gap-3.5 p-5 pt-0">
                <p className="text-body leading-relaxed text-ink">{localized(item.analysis.summary, loc)}</p>
                {!!item.analysis.signals.length && (
                  <ul className="flex flex-wrap gap-1.5">
                    {item.analysis.signals.map((s) => (
                      <li key={s.code} className="inline-flex">
                        <Tag variant={s.level === "crisis" ? "danger" : "warning"} size="sm" text={tc(`signals.${s.code}`)} />
                      </li>
                    ))}
                  </ul>
                )}
                {!!item.analysis.themes.length && (
                  <p className="text-compact text-ink-soft">
                    {item.analysis.themes.map((theme) => `${tagLabel(theme.tag, locale)} ${theme.count}`).join(" · ")}
                  </p>
                )}
                <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-compact sm:grid-cols-3">
                  {[
                    [tc("stats.checkins"), item.analysis.stats.checkins],
                    [tc("stats.overdueFollowUps"), item.analysis.stats.overdueFollowUps],
                    [tc("stats.openPrayers"), item.analysis.stats.openPrayers],
                    [tc("stats.watchPrayers"), item.analysis.stats.watchPrayers],
                    [tc("stats.concernPrayers"), item.analysis.stats.concernPrayers],
                    [tc("stats.crisisPrayers"), item.analysis.stats.crisisPrayers],
                  ].map(([label, value]) => (
                    <div key={label} className="flex items-baseline justify-between gap-2 border-paper-deep pt-1 first:border-0 sm:border-t">
                      <dt className="sr-only">{label}</dt>
                      <dd className="text-compact text-ink-soft">
                        {label}{locale === "en" ? ": " : "："}
                        <span className="font-semibold tabular-nums text-ink">{value}</span>
                      </dd>
                    </div>
                  ))}
                </dl>
                <div>
                  <Link className={buttonVariants({ size: "sm", variant: "outline" })} href={`/pastor/care/${item.group.id}`} data-testid="open-group-care">
                    {t("openGroup")}
                  </Link>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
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
                  <li key={p.evidence.id} className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0">
                    <div className="flex items-start gap-3">
                      <span
                        aria-hidden
                        className="grid size-8 shrink-0 place-items-center rounded-full bg-[linear-gradient(135deg,var(--primary)_0%,oklch(0.62_0.24_330)_100%)] text-compact font-semibold text-white shadow-[0_4px_10px_-4px_oklch(0.606_0.25_292/0.6)]"
                      >
                        {initials(p.displayName ?? group.name)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span className="font-medium text-ink">{p.displayName ?? t("leaderFallback")}</span>
                          <span className="text-ink-soft">{group.name}</span>
                          <span className="text-compact tabular-nums text-ink-soft">{fmtDate(p.evidence.occurredAt)}</span>
                        </div>
                        {p.body && <p className="mt-1 text-ink">{p.body}</p>}
                      </div>
                    </div>
                    <ActionButton
                      action={resolveSupportStateAction.bind(null, group.id, p.evidence.id)}
                      label={t("resolve")}
                      variant="outline"
                      size="sm"
                    />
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
                    <li key={p.evidence.id} className="flex flex-col gap-1.5 py-4 first:pt-0 last:pb-0">
                      <div className="flex items-start gap-3">
                        <span
                          aria-hidden
                          className={`grid size-8 shrink-0 place-items-center rounded-full text-compact font-semibold ${
                            p.displayName
                              ? "bg-[linear-gradient(135deg,var(--primary)_0%,oklch(0.62_0.24_330)_100%)] text-white shadow-[0_4px_10px_-4px_oklch(0.606_0.25_292/0.6)]"
                              : "bg-paper-deep text-ink-soft"
                          }`}
                        >
                          {p.displayName ? initials(p.displayName) : <UserRound className="size-3.5" />}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-compact text-ink-soft">
                            <span className="font-medium text-ink">{p.displayName ?? tc("prayer.anonymousAuthor")}</span>
                            <span>{group.name}</span>
                            {severity !== "none" && <SeverityBadge severity={severity} />}
                            <span className="tabular-nums">{fmtDate(p.evidence.occurredAt)}</span>
                          </div>
                          <p className="mt-1 text-ink">{p.body}</p>
                          <span className="mt-0.5 block text-compact text-ink-soft">
                            {tc("prayer.prayedCount", { n: p.evidence.kind === "prayer" ? p.evidence.prayedCount : 0 })}
                          </span>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Card data-testid="hub-cta" className="bg-accent/50 ring-1 ring-primary/15">
        <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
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
            <Link className="font-medium text-primary underline-offset-4 hover:underline" href="/pastor">
              {t("catalogLink")}
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
