import { getLocale, getTranslations } from "next-intl/server";
import { CareUnavailable } from "@/components/care/unavailable";
import { PrayButton } from "@/components/care/pray-button";
import { PrayerForm } from "@/components/care/prayer-form";
import { PrayerViewTracker } from "@/components/care/prayer-view-tracker";
import { PulseForm } from "@/components/care/pulse-form";
import { CrisisResources } from "@/components/survey/crisis-resources";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
        <h1 className="font-display text-fluid-display text-balance font-semibold text-ink">{t("notFoundTitle")}</h1>
        <p className="mt-2 text-body text-ink-soft">{t("notFoundBody")}</p>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 py-5 sm:gap-6 sm:py-8" data-testid="member-care-page">
      <div className="page-enter flex flex-col gap-3">
        <div>
          <h1 className="font-display text-fluid-display text-balance font-semibold text-ink [overflow-wrap:anywhere]">{data.group.name}</h1>
          <p className="mt-1 text-pretty text-body text-ink-soft">{t("intro")}</p>
        </div>
        <nav aria-label={t("quickLinks")} className="flex flex-wrap gap-2" data-testid="member-quick-actions">
          <a className={buttonVariants({ size: "sm", className: "min-h-11" })} href="#prayer-form">
            {t("prayerJump")}
          </a>
          <a className={buttonVariants({ size: "sm", variant: "outline", className: "min-h-11" })} href="#checkin-form">
            {t("checkinJump")}
          </a>
        </nav>
      </div>

      <PrayerViewTracker
        prayerIds={data.prayers.flatMap((p) => (p.evidence.kind === "prayer" ? [p.evidence.id] : []))}
        action={recordPrayerViewsAction.bind(null, token)}
      />

      <CrisisResources prominent={false} locale={locale} />

      <details className="group rounded-[12px] bg-paper-deep/40 px-4 ring-1 ring-rule/70" data-testid="member-consent-notice">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 font-display text-prose font-semibold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary [&::-webkit-details-marker]:hidden">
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

      <Card id="prayer-form" tabIndex={-1} className="scroll-mt-4 focus:outline-none">
        <CardHeader className="p-4 pb-2 sm:p-5 sm:pb-3">
          <CardTitle>{t("addPrayerTitle")}</CardTitle>
          <CardDescription>{t("privacyNote")}</CardDescription>
        </CardHeader>
        <CardContent className="p-4 pt-0 sm:p-5 sm:pt-0" data-testid="member-prayer-form">
          <PrayerForm mode="member" submitAction={submitMemberPrayerAction.bind(null, token)} />
        </CardContent>
      </Card>

      <Card id="checkin-form" tabIndex={-1} className="scroll-mt-4 focus:outline-none">
        <CardHeader className="p-4 pb-2 sm:p-5 sm:pb-3">
          <CardTitle>{t("checkinTitle")}</CardTitle>
          <CardDescription>{t("checkinHint")}</CardDescription>
        </CardHeader>
        <CardContent className="p-4 pt-0 sm:p-5 sm:pt-0" data-testid="member-pulse-form">
          <PulseForm mode="member" submitAction={submitMemberCheckinAction.bind(null, token)} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="p-4 pb-2 sm:p-5 sm:pb-3">
          <CardTitle>{t("prayerTitle")}</CardTitle>
          <CardDescription>{t("prayerHint")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 p-4 pt-0 sm:p-5 sm:pt-0" data-testid="member-prayer-list">
          {data.prayers.length === 0 ? (
            <p className="text-body text-ink-soft">{t("prayerEmpty")}</p>
          ) : (
            <ul className="flex flex-col divide-y divide-rule">
              {data.prayers.map((p) => {
                if (p.evidence.kind !== "prayer") return null;
                const engagement = data.engagement[p.evidence.id];
                return (
                  <li key={p.evidence.id} className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-body font-medium text-ink">{p.displayName ?? t("anonymous")}</span>
                      {p.evidence.status === "answered" && (
                        <span className="text-compact font-medium text-success">{tc("prayer.answered")}</span>
                      )}
                    </div>
                    <p className="text-prose leading-relaxed text-ink">{p.body}</p>
                    <div className="flex flex-wrap items-end gap-2">
                      <PrayButton
                        count={engagement?.count ?? p.evidence.prayedCount}
                        reacted={engagement?.reacted ?? false}
                        seenCount={engagement?.seenCount ?? 0}
                        action={togglePrayerReactionAction.bind(null, token, p.evidence.id)}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
