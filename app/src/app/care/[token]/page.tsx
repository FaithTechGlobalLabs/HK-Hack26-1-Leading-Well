import { Check, Heart, UserRound } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { MemberDock } from "@/components/care/member-dock";
import { CareUnavailable } from "@/components/care/unavailable";
import { PrayButton } from "@/components/care/pray-button";
import { PrayerForm } from "@/components/care/prayer-form";
import { PrayerViewTracker } from "@/components/care/prayer-view-tracker";
import { PulseForm } from "@/components/care/pulse-form";
import { CrisisResources } from "@/components/survey/crisis-resources";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { readMemberActorRef } from "@/lib/care/actor-ref";
import { getMemberCarePage } from "@/lib/care/service";
import { getRepo } from "@/lib/data";
import { copyFor } from "@/lib/pilot/consent";
import {
  recordPrayerViewsAction,
  submitMemberCheckinAction,
  submitMemberPrayerAction,
  togglePrayerReactionAction,
} from "./actions";

export const metadata = { robots: { index: false, follow: false } };

function initials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  return words
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
}

export default async function MemberCarePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const repo = getRepo();
  if (!repo.care) return <CareUnavailable />;
  const actorRef = await readMemberActorRef();
  const data = await getMemberCarePage(token, repo, actorRef);
  const t = await getTranslations("member");
  const tc = await getTranslations("care");
  const locale = await getLocale();
  const consent = copyFor(locale);

  if (!data) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <h1 className="font-display text-fluid-display text-balance font-semibold tracking-[-0.02em] text-ink">{t("notFoundTitle")}</h1>
        <p className="mt-2 text-body text-ink-soft">{t("notFoundBody")}</p>
      </div>
    );
  }

  const prayers = data.prayers.flatMap((p) => {
    if (p.evidence.kind !== "prayer") return [];
    const engagement = data.engagement[p.evidence.id];
    const count = engagement?.count ?? p.evidence.prayedCount;
    const band = p.evidence.status === "answered" ? "answered" : count > 0 ? "praying" : "new";
    return [{ ...p, evidence: p.evidence, engagement, count, band }];
  });
  const columns = [
    { key: "new" as const, title: t("boardNew"), empty: t("boardEmptyNew"), dot: "bg-primary", tint: "text-primary", head: "bg-accent/50" },
    { key: "praying" as const, title: t("boardPraying"), empty: t("boardEmptyPraying"), dot: "bg-warning", tint: "text-warning", head: "bg-watch-wash/60" },
    { key: "answered" as const, title: t("boardAnswered"), empty: t("boardEmptyAnswered"), dot: "bg-success", tint: "text-success", head: "bg-steady-wash/70" },
  ];

  return (
    <div className="mx-auto flex w-full max-w-[1120px] flex-col gap-4 px-4 pt-3 pb-28 sm:gap-6 sm:px-6 sm:py-8 md:pb-8" data-testid="member-care-page">
      <div className="pulse-hero page-enter flex flex-col gap-3 rounded-[24px] p-4 ring-1 ring-primary/10 sm:gap-4 sm:rounded-[28px] sm:p-7">
        <span aria-hidden className="pointer-events-none absolute -top-20 -right-12 size-56 rounded-full bg-[oklch(0.72_0.22_330/0.3)] blur-3xl" />
        <span aria-hidden className="pointer-events-none absolute -bottom-24 -left-10 size-48 rounded-full bg-[oklch(0.7_0.2_220/0.25)] blur-3xl" />
        <div className="relative flex items-start gap-3">
          <span
            aria-hidden
            className="mt-0.5 grid size-10 shrink-0 place-items-center rounded-[12px] bg-[linear-gradient(135deg,var(--primary)_0%,oklch(0.62_0.24_330)_100%)] text-white shadow-[0_8px_20px_-8px_oklch(0.606_0.25_292/0.65)] sm:size-11 sm:rounded-[14px]"
          >
            <Heart className="size-4 sm:size-5" />
          </span>
          <div className="min-w-0">
            <h1 className="font-display text-fluid-display text-balance font-bold tracking-[-0.035em] text-ink [overflow-wrap:anywhere]">
              {data.group.name}
            </h1>
            <p className="sr-only mt-1 text-pretty text-body text-ink-soft sm:not-sr-only sm:block">{t("intro")}</p>
          </div>
        </div>
        <nav aria-label={t("quickLinks")} className="relative flex flex-wrap gap-2" data-testid="member-quick-actions">
          <a className={buttonVariants({ size: "sm", className: "min-h-11" })} href="#prayer-form">
            {t("prayerJump")}
          </a>
          <a className={buttonVariants({ size: "sm", variant: "outline", className: "min-h-11 bg-card/80 backdrop-blur" })} href="#checkin-form">
            {t("checkinJump")}
          </a>
        </nav>
      </div>

      <PrayerViewTracker
        prayerIds={data.prayers.flatMap((p) => (p.evidence.kind === "prayer" ? [p.evidence.id] : []))}
        action={recordPrayerViewsAction.bind(null, token)}
      />

      <CrisisResources prominent={false} locale={locale} />

      <details className="group rounded-[16px] bg-card/85 px-4 ring-1 ring-rule/70 backdrop-blur" data-testid="member-consent-notice">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 font-display text-body font-semibold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary [&::-webkit-details-marker]:hidden">
          {consent.title}
          <span aria-hidden className="inline-block text-ink-soft transition-transform duration-150 group-open:rotate-180">⌄</span>
        </summary>
        <div className="flex flex-col gap-1.5 pb-4 text-compact text-ink-soft">
          <p>{consent.intro}</p>
          <p>{consent.data}</p>
          <p>{consent.visibility}</p>
          <p>{consent.scorecard}</p>
        </div>
      </details>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:items-start">
        <Card id="prayer-form" tabIndex={-1} className="scroll-mt-20 focus:outline-none">
          <CardHeader className="p-4 pb-2 sm:p-5 sm:pb-3">
            <CardTitle>{t("addPrayerTitle")}</CardTitle>
            <CardDescription>{t("privacyNote")}</CardDescription>
          </CardHeader>
          <CardContent className="p-4 pt-0 sm:p-5 sm:pt-0" data-testid="member-prayer-form">
            <PrayerForm mode="member" submitAction={submitMemberPrayerAction.bind(null, token)} />
          </CardContent>
        </Card>

        <Card id="checkin-form" tabIndex={-1} className="scroll-mt-20 focus:outline-none">
          <CardHeader className="p-4 pb-2 sm:p-5 sm:pb-3">
            <CardTitle>{t("checkinTitle")}</CardTitle>
            <CardDescription>{t("checkinHint")}</CardDescription>
          </CardHeader>
          <CardContent className="p-4 pt-0 sm:p-5 sm:pt-0" data-testid="member-pulse-form">
            <PulseForm mode="member" submitAction={submitMemberCheckinAction.bind(null, token)} />
          </CardContent>
        </Card>
      </div>

      <section
        id="prayer-board"
        aria-labelledby="prayer-board-heading"
        className="scroll-mt-24 rounded-[24px] bg-paper-deep/60 p-2.5 ring-1 ring-rule/70 sm:p-3.5"
        data-testid="member-prayer-list"
      >
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2 px-1">
          <div>
            <h2 id="prayer-board-heading" className="flex items-center gap-2 font-display text-heading font-semibold tracking-[-0.02em] text-ink">
              <span className="grid size-8 place-items-center rounded-[10px] bg-[linear-gradient(135deg,var(--primary)_0%,oklch(0.62_0.24_330)_100%)] text-primary-foreground" aria-hidden>
                <Heart className="size-4" />
              </span>
              {t("prayerTitle")}
            </h2>
            <p className="mt-0.5 text-body text-ink-soft">{t("prayerHint")}</p>
          </div>
        </div>
        <div className="grid grid-cols-1 items-start gap-3 md:grid-cols-3">
          {columns.map((col) => {
            const items = prayers.filter((p) => p.band === col.key);
            return (
              <div
                key={col.key}
                className="flex min-w-0 flex-col"
                data-testid={`prayer-column-${col.key}`}
              >
                <div className={`flex items-center justify-between gap-2 rounded-[14px] px-3 py-2.5 ${col.head}`}>
                  <h3 className="flex items-center gap-2 text-body font-semibold text-ink">
                    <span className={`size-2 shrink-0 rounded-full ${col.dot}`} aria-hidden />
                    {col.title}
                  </h3>
                  <span className="rounded-[6px] bg-paper-deep px-1.5 py-0.5 text-compact leading-tight tabular-nums text-ink-soft">
                    {items.length}
                  </span>
                </div>
                <ul className="flex flex-1 flex-col gap-2 p-2">
                  {items.length === 0 ? (
                    col.key === "new" ? (
                      <li className="list-none">
                        <EmptyState
                          icon={<Heart className="size-5" />}
                          title={col.empty}
                          action={
                            <a className={buttonVariants({ size: "sm" })} href="#prayer-form">
                              {t("prayerJump")}
                            </a>
                          }
                        />
                      </li>
                    ) : (
                      <li className="grid min-h-24 place-items-center rounded-[8px] border border-dashed border-rule px-3 py-6 text-center text-compact text-ink-soft">
                        {col.empty}
                      </li>
                    )
                  ) : (
                    items.map((p) => (
                      <li
                        key={p.evidence.id}
                        className="pulse-lift flex flex-col gap-2.5 rounded-[16px] bg-card p-3.5 shadow-[0_1px_2px_rgba(46,16,101,0.05),0_10px_24px_-16px_rgba(46,16,101,0.3)] ring-1 ring-rule/70"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="flex min-w-0 items-center gap-2">
                            <span
                              aria-hidden
                              className={`grid size-7 shrink-0 place-items-center rounded-full text-compact font-semibold ${
                                p.displayName
                                  ? "bg-[linear-gradient(135deg,var(--primary)_0%,oklch(0.62_0.24_330)_100%)] text-white shadow-[0_4px_10px_-4px_oklch(0.606_0.25_292/0.6)]"
                                  : "bg-paper-deep text-ink-soft"
                              }`}
                            >
                              {p.displayName ? initials(p.displayName) : <UserRound className="size-3.5" />}
                            </span>
                            <span className="truncate text-compact font-semibold text-ink">{p.displayName ?? t("anonymous")}</span>
                          </span>
                          {p.evidence.status === "answered" && (
                            <span className={`inline-flex items-center gap-1 text-compact font-medium ${col.tint}`}>
                              <Check className="size-3.5" aria-hidden />
                              {tc("prayer.answered")}
                            </span>
                          )}
                        </div>
                        <p className="text-body leading-relaxed text-ink">{p.body}</p>
                        <div className="flex flex-wrap items-end gap-2 pt-0.5">
                          <PrayButton
                            count={p.count}
                            reacted={p.engagement?.reacted ?? false}
                            seenCount={p.engagement?.seenCount ?? 0}
                            action={togglePrayerReactionAction.bind(null, token, p.evidence.id)}
                          />
                        </div>
                      </li>
                    ))
                  )}
                </ul>
              </div>
            );
          })}
        </div>
      </section>

      <MemberDock
        ariaLabel={t("quickLinks")}
        links={[
          { href: "#prayer-form", label: t("prayerJump"), icon: "heart" },
          { href: "#checkin-form", label: t("checkinJump"), icon: "pulse" },
          { href: "#prayer-board", label: t("prayerTitle"), icon: "board" },
        ]}
      />
    </div>
  );
}
