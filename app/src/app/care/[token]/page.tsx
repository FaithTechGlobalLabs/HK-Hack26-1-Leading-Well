import { getLocale, getTranslations } from "next-intl/server";
import { CareUnavailable } from "@/components/care/unavailable";
import { PrayButton } from "@/components/care/pray-button";
import { PrayerForm } from "@/components/care/prayer-form";
import { PulseForm } from "@/components/care/pulse-form";
import { CrisisResources } from "@/components/survey/crisis-resources";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getMemberCarePage } from "@/lib/care/service";
import { getRepo } from "@/lib/data";
import { copyFor } from "@/lib/pilot/consent";
import { prayForRequestAction, submitMemberCheckinAction, submitMemberPrayerAction } from "./actions";

export const metadata = { robots: { index: false, follow: false } };

export default async function MemberCarePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const repo = getRepo();
  if (!repo.care) return <CareUnavailable />;
  const data = await getMemberCarePage(token, repo);
  const t = await getTranslations("member");
  const tc = await getTranslations("care");
  const locale = await getLocale();
  const consent = copyFor(locale);

  if (!data) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <h1 className="text-heading font-semibold">{t("notFoundTitle")}</h1>
        <p className="mt-2 text-body text-muted-foreground">{t("notFoundBody")}</p>
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4 px-4 py-4 sm:gap-6 sm:py-8" data-testid="member-care-page">
      <div className="flex flex-col gap-3">
        <div>
          <h1 className="text-heading font-bold">{data.group.name}</h1>
          <p className="text-body text-muted-foreground">{t("intro")}</p>
        </div>
        <nav aria-label={t("quickLinks")} className="flex flex-wrap gap-2" data-testid="member-quick-actions">
          <a className={buttonVariants({ size: "sm" })} href="#prayer-form">
            {t("prayerJump")}
          </a>
          <a className={buttonVariants({ size: "sm", variant: "outline" })} href="#checkin-form">
            {t("checkinJump")}
          </a>
        </nav>
      </div>

      <CrisisResources prominent={false} locale={locale} />

      <Card data-testid="member-consent-notice">
        <CardHeader className="p-4 pb-2">
          <CardTitle>{consent.title}</CardTitle>
          <CardDescription>{consent.intro}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-1.5 p-4 pt-0 text-body">
          <p>{consent.data}</p>
          <p>{consent.visibility}</p>
          <p>{consent.scorecard}</p>
        </CardContent>
      </Card>

      <Card id="prayer-form" tabIndex={-1} className="scroll-mt-4 focus:outline-none">
        <CardHeader className="p-4 pb-2">
          <CardTitle>{t("addPrayerTitle")}</CardTitle>
          <CardDescription>{t("privacyNote")}</CardDescription>
        </CardHeader>
        <CardContent className="p-4 pt-0" data-testid="member-prayer-form">
          <PrayerForm mode="member" submitAction={submitMemberPrayerAction.bind(null, token)} />
        </CardContent>
      </Card>

      <Card id="checkin-form" tabIndex={-1} className="scroll-mt-4 focus:outline-none">
        <CardHeader className="p-4 pb-2">
          <CardTitle>{t("checkinTitle")}</CardTitle>
          <CardDescription>{t("checkinHint")}</CardDescription>
        </CardHeader>
        <CardContent className="p-4 pt-0" data-testid="member-pulse-form">
          <PulseForm mode="member" submitAction={submitMemberCheckinAction.bind(null, token)} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("prayerTitle")}</CardTitle>
          <CardDescription>{t("prayerHint")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3" data-testid="member-prayer-list">
          {data.prayers.length === 0 ? (
            <p className="text-body text-muted-foreground">{t("prayerEmpty")}</p>
          ) : (
            <ul className="flex flex-col divide-y">
              {data.prayers.map((p) => {
                if (p.evidence.kind !== "prayer") return null;
                return (
                  <li key={p.evidence.id} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-body font-medium">{p.displayName ?? t("anonymous")}</span>
                      {p.evidence.status === "answered" && (
                        <span className="text-compact font-medium text-success">{tc("prayer.answered")}</span>
                      )}
                    </div>
                    <p className="text-body">{p.body}</p>
                    <div className="flex items-center gap-2">
                      <PrayButton
                        count={p.evidence.prayedCount}
                        action={prayForRequestAction.bind(null, token, p.evidence.id)}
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
