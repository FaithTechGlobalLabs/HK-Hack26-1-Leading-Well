import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { SeverityBadge } from "@/components/care/severity-badge";
import { WeeklyActionList } from "@/components/care/weekly-action-list";
import { WeeklyDigestCopy } from "@/components/care/weekly-digest-copy";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input, Label, Select } from "@/components/ui/input";
import { PageMasthead } from "@/components/ui/page-masthead";
import { ActionForm } from "@/components/care/action-form";
import { getLeaderGroupSnapshots } from "@/lib/care/service";
import { localized } from "@/lib/care/text";
import { getRepo } from "@/lib/data";
import { requireRole } from "@/lib/supabase/guards";
import { ConsentGate } from "@/components/pilot/consent-gate";
import { PILOT_CONSENT_VERSION } from "@/lib/pilot/consent";
import { phaseFor, timingFromChurch } from "@/lib/pilot/survey";
import { createGroupStateAction, createSeasonStateAction, updateGroupStateAction } from "./actions";

export default async function LeaderPage() {
  const repo = getRepo();
  const user = await requireRole("leader", repo);
  const staffConsent = repo.getStaffConsent ? await repo.getStaffConsent(user, PILOT_CONSENT_VERSION) : true;
  if (!staffConsent) return <ConsentGate />;
  const t = await getTranslations("leader");
  const tc = await getTranslations("common");
  const tCare = await getTranslations("care");
  const tPilot = await getTranslations("pilot");
  const locale = await getLocale();
  const church = await repo.getChurch(user.church_id);
  const surveyPhase = phaseFor(timingFromChurch(church), new Date().toISOString());
  const groups = await repo.listGroups(user);
  const snapshots = repo.care ? await getLeaderGroupSnapshots(user, repo) : [];
  const snapshotByGroup = new Map(snapshots.map((s) => [s.groupId, s]));
  const data = await Promise.all(
    groups.map(async (g) => {
      const seasons = await repo.listSeasons(g.id);
      const counts = await Promise.all(seasons.map(async (s) => (await repo.listResponses(s.id)).length));
      return { group: g, seasons: seasons.map((s, i) => ({ ...s, responses: counts[i] })) };
    }),
  );
  const digestGroups = data.flatMap(({ group }) => {
    const digest = snapshotByGroup.get(group.id)?.digest;
    return digest ? [{ groupName: group.name, digest }] : [];
  });

  return (
    <div className="mx-auto flex w-full max-w-[1140px] flex-col gap-6 px-4 py-8">
      <PageMasthead
        title={t("title")}
        lede={t("subtitle")}
        actions={digestGroups.length > 0 ? <WeeklyDigestCopy groups={digestGroups} /> : undefined}
      />

      {surveyPhase && (
        <Card data-testid="pilot-survey-card" className="bg-paper-deep/50">
          <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="min-w-0">
              <CardTitle className="text-title">{tPilot("surveyTitle")}</CardTitle>
              <CardDescription className="mt-0.5">{tPilot(surveyPhase === "before" ? "surveyBeforeHint" : "surveyAfterHint")}</CardDescription>
            </div>
            <Link href="/leader/pilot-survey" className={buttonVariants({ size: "sm", variant: "secondary" })} data-testid="open-pilot-survey">
              {tPilot("openSurvey")}
            </Link>
          </CardContent>
        </Card>
      )}

      {data.length === 0 && <p className="rounded-[12px] bg-paper-deep/50 p-6 text-center text-body text-ink-soft">{t("noGroups")}</p>}
      {!repo.care && <p className="text-body text-ink-soft">{tCare("unavailableShort")}</p>}

      {data.map(({ group, seasons }) => {
        const snapshot = snapshotByGroup.get(group.id)?.analysis;
        const digest = snapshotByGroup.get(group.id)?.digest;
        return (
          <Card key={group.id} data-testid="group-card">
            <CardHeader className="p-5 pb-4 sm:p-6 sm:pb-4">
              <div>
                <CardTitle className="text-fluid-display text-balance [overflow-wrap:anywhere]">{group.name}</CardTitle>
                <CardDescription className="mt-1">
                  {group.locale === "en" ? "English" : "繁體中文"} · {group.has_rightnow_access ? t("rightnowYes") : t("rightnowNo")}
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent className="flex flex-col gap-6 p-5 pt-0 sm:p-6 sm:pt-0">
              {snapshot && (
                <div className="flex flex-col gap-3 rounded-[12px] bg-paper-deep/60 p-4" data-testid="care-snapshot">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <SeverityBadge severity={snapshot.severity} />
                    <Link className={buttonVariants({ size: "sm" })} href={`/leader/care/${group.id}`} data-testid="open-care-hub">
                      {tCare("openCareHub")}
                    </Link>
                  </div>
                  <p className="text-body text-ink">{localized(snapshot.summary, locale === "en" ? "en" : "zh-Hant")}</p>
                  <div className="flex flex-wrap gap-x-5 gap-y-1 text-compact text-ink-soft">
                    <span className="tabular-nums">
                      {tCare("stats.checkins")}: {snapshot.stats.checkins}
                    </span>
                    <span className="tabular-nums">
                      {tCare("stats.openFollowUps")}: {snapshot.stats.openFollowUps}
                    </span>
                    <span className="tabular-nums">
                      {tCare("stats.overdueFollowUps")}: {snapshot.stats.overdueFollowUps}
                    </span>
                  </div>
                </div>
              )}
              {digest && <WeeklyActionList groupId={group.id} digest={digest} />}
              <div className="flex flex-col gap-2">
                {seasons.length === 0 ? (
                  <p className="text-body text-ink-soft">{t("noSeasons")}</p>
                ) : (
                  <ul className="flex flex-col divide-y divide-rule border-t border-rule">
                    {seasons.map((s) => (
                      <li key={s.id} className="flex flex-wrap items-center gap-3 py-3">
                        <div className="mr-auto">
                          <p className="text-body font-medium text-ink">{s.name}</p>
                          <p className="text-compact text-ink-soft tabular-nums">
                            {t("weeks", { n: s.target_weeks })} · {t("responses", { n: s.responses })} · {t(`status.${s.status}`)}
                          </p>
                        </div>
                        <Link
                          className="inline-flex min-h-10 items-center text-body font-medium text-primary underline decoration-transparent underline-offset-4 transition-colors duration-150 hover:decoration-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                          href={`/leader/seasons/${s.id}`}
                        >
                          {t("openDashboard")}
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <ActionForm
                action={createSeasonStateAction.bind(null, group.id)}
                className="flex flex-wrap items-end gap-3 border-t border-rule pt-4"
                submitLabel={t("createSeason")}
                variant="secondary"
                inline
              >
                <div className="flex min-w-0 flex-1 basis-48 flex-col gap-1">
                  <Label htmlFor={`season-${group.id}`}>{t("newSeason")}</Label>
                  <Input id={`season-${group.id}`} name="name" placeholder={t("seasonPlaceholder")} required />
                </div>
                <div className="flex w-24 flex-col gap-1">
                  <Label htmlFor={`weeks-${group.id}`}>{t("targetWeeks")}</Label>
                  <Input id={`weeks-${group.id}`} name="weeks" type="number" min={1} max={52} defaultValue={6} />
                </div>
              </ActionForm>
              <ActionForm
                action={updateGroupStateAction.bind(null, group.id)}
                className="flex flex-wrap items-center gap-3 rounded-[10px] bg-paper-deep/50 p-3 text-body"
                submitLabel={tc("save")}
                variant="outline"
                size="sm"
                inline
              >
                <Label htmlFor={`locale-${group.id}`} className="sr-only">
                  {tc("language")}
                </Label>
                <Select id={`locale-${group.id}`} name="locale" defaultValue={group.locale} className="h-10 w-auto min-w-28 max-w-full" aria-label={tc("language")}>
                  <option value="zh-Hant">繁體中文</option>
                  <option value="en">English</option>
                </Select>
                <label className="flex min-h-11 items-center gap-2">
                  <Checkbox name="rightnow" defaultChecked={group.has_rightnow_access} />
                  {t("rightnowAccess")}
                </label>
              </ActionForm>
            </CardContent>
          </Card>
        );
      })}

      <Card>
        <CardHeader>
          <CardTitle>{t("newGroup")}</CardTitle>
        </CardHeader>
        <CardContent>
          <ActionForm
            action={createGroupStateAction}
            className="grid gap-3 sm:grid-cols-2 sm:items-end"
            submitLabel={t("createGroup")}
            submitClassName="sm:col-span-2 sm:justify-self-end"
            inline
          >
            <div className="flex flex-col gap-1">
              <Label htmlFor="group-name">{t("groupName")}</Label>
              <Input id="group-name" name="name" required />
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor="group-locale" className="sr-only">
                {tc("language")}
              </Label>
              <Select id="group-locale" name="locale" defaultValue="zh-Hant" className="w-full" aria-label={tc("language")}>
                <option value="zh-Hant">繁體中文</option>
                <option value="en">English</option>
              </Select>
            </div>
            <label className="flex min-h-11 items-center gap-2 text-body sm:col-span-2">
              <Checkbox name="rightnow" />
              {t("rightnowAccess")}
            </label>
          </ActionForm>
        </CardContent>
      </Card>
    </div>
  );
}
