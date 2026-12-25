import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { SeverityBadge } from "@/components/care/severity-badge";
import { WeeklyActionList } from "@/components/care/weekly-action-list";
import { LeaderWellbeingCard } from "@/components/care/wellbeing-card";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input, Label, Select } from "@/components/ui/input";
import { ActionForm } from "@/components/care/action-form";
import { getLeaderGroupSnapshots } from "@/lib/care/service";
import { localized } from "@/lib/care/text";
import { getLeaderWellbeing, WellbeingUnavailableError } from "@/lib/care/wellbeing-service";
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
  const tWellbeing = await getTranslations("wellbeing");
  const locale = await getLocale();
  const church = await repo.getChurch(user.church_id);
  const surveyPhase = phaseFor(timingFromChurch(church), new Date().toISOString());
  const groups = await repo.listGroups(user);
  const snapshots = repo.care ? await getLeaderGroupSnapshots(user, repo) : [];
  let wellbeing: Awaited<ReturnType<typeof getLeaderWellbeing>> | null = null;
  if (repo.wellbeing) {
    try {
      wellbeing = await getLeaderWellbeing(user, repo);
    } catch (error) {
      if (!(error instanceof WellbeingUnavailableError)) throw error;
    }
  }
  const snapshotByGroup = new Map(snapshots.map((s) => [s.groupId, s]));
  const data = await Promise.all(
    groups.map(async (g) => {
      const seasons = await repo.listSeasons(g.id);
      const counts = await Promise.all(seasons.map(async (s) => (await repo.listResponses(s.id)).length));
      return { group: g, seasons: seasons.map((s, i) => ({ ...s, responses: counts[i] })) };
    }),
  );

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8">
      <div>
        <h1 className="text-heading font-bold">{t("title")}</h1>
        <p className="text-body text-muted-foreground">{t("subtitle")}</p>
      </div>

      {surveyPhase && (
        <Card data-testid="pilot-survey-card">
          <CardHeader>
            <CardTitle>{tPilot("surveyTitle")}</CardTitle>
            <CardDescription>{tPilot(surveyPhase === "before" ? "surveyBeforeHint" : "surveyAfterHint")}</CardDescription>
          </CardHeader>
          <CardContent>
            <Link href="/leader/pilot-survey" className={buttonVariants({ size: "sm" })} data-testid="open-pilot-survey">
              {tPilot("openSurvey")}
            </Link>
          </CardContent>
        </Card>
      )}

      {wellbeing ? (
        <LeaderWellbeingCard
          data={wellbeing}
          groups={groups.map((group) => ({ id: group.id, name: group.name }))}
        />
      ) : (
        <Card data-testid="wellbeing-card">
          <CardHeader>
            <CardTitle>{tWellbeing("title")}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-body text-muted-foreground">{tWellbeing("demoOnly")}</p>
          </CardContent>
        </Card>
      )}

      {data.length === 0 && <p className="rounded-lg border border-dashed p-6 text-center text-body text-muted-foreground">{t("noGroups")}</p>}
      {!repo.care && <p className="text-body text-muted-foreground">{tCare("unavailableShort")}</p>}

      {data.map(({ group, seasons }) => {
        const snapshot = snapshotByGroup.get(group.id);
        return (
          <Card key={group.id} data-testid="group-card">
            <CardHeader className="flex-row flex-wrap items-start justify-between gap-3">
              <div>
                <CardTitle>{group.name}</CardTitle>
                <CardDescription>
                  {group.locale === "en" ? "English" : "繁體中文"} · {group.has_rightnow_access ? t("rightnowYes") : t("rightnowNo")}
                </CardDescription>
              </div>
              <ActionForm
                action={updateGroupStateAction.bind(null, group.id)}
                className="flex flex-wrap items-center gap-2 text-body"
                submitLabel={tc("save")}
                variant="outline"
                size="sm"
              >
                <Select name="locale" defaultValue={group.locale} className="h-9 w-auto" aria-label={tc("language")}>
                  <option value="zh-Hant">繁體中文</option>
                  <option value="en">English</option>
                </Select>
                <label className="flex min-h-11 items-center gap-1.5">
                  <Checkbox name="rightnow" defaultChecked={group.has_rightnow_access} />
                  {t("rightnowAccess")}
                </label>
              </ActionForm>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              {snapshot && (
                <div className="flex flex-col gap-2 rounded-lg bg-muted/40 p-3" data-testid="care-snapshot">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <SeverityBadge severity={snapshot.analysis.severity} />
                    <Link className={buttonVariants({ size: "sm" })} href={`/leader/care/${group.id}`} data-testid="open-care-hub">
                      {tCare("openCareHub")}
                    </Link>
                  </div>
                  <p className="text-body">{localized(snapshot.analysis.summary, locale === "en" ? "en" : "zh-Hant")}</p>
                  <div className="flex flex-wrap gap-4 text-compact text-muted-foreground">
                    <span>
                      {tCare("stats.checkins")}: {snapshot.analysis.stats.checkins}
                    </span>
                    <span>
                      {tCare("stats.openFollowUps")}: {snapshot.analysis.stats.openFollowUps}
                    </span>
                    <span>
                      {tCare("stats.overdueFollowUps")}: {snapshot.analysis.stats.overdueFollowUps}
                    </span>
                  </div>
                </div>
              )}
              {snapshot && <WeeklyActionList groupId={group.id} groupName={group.name} digest={snapshot.digest} />}
              {seasons.length === 0 ? (
                <p className="text-body text-muted-foreground">{t("noSeasons")}</p>
              ) : (
                <ul className="flex flex-col divide-y">
                  {seasons.map((s) => (
                    <li key={s.id} className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0">
                      <div className="mr-auto">
                        <p className="text-body font-medium">{s.name}</p>
                        <p className="text-compact text-muted-foreground">
                          {t("weeks", { n: s.target_weeks })} · {t("responses", { n: s.responses })} · {t(`status.${s.status}`)}
                        </p>
                      </div>
                      <Link className="inline-flex min-h-6 items-center text-body font-medium text-primary underline underline-offset-4" href={`/leader/seasons/${s.id}`}>
                        {t("openDashboard")}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              <ActionForm
                action={createSeasonStateAction.bind(null, group.id)}
                className="flex flex-wrap items-end gap-2"
                submitLabel={t("createSeason")}
                variant="secondary"
              >
                <div className="flex min-w-48 flex-1 flex-col gap-1">
                  <Label htmlFor={`season-${group.id}`}>{t("newSeason")}</Label>
                  <Input id={`season-${group.id}`} name="name" placeholder={t("seasonPlaceholder")} required />
                </div>
                <div className="flex w-28 flex-col gap-1">
                  <Label htmlFor={`weeks-${group.id}`}>{t("targetWeeks")}</Label>
                  <Input id={`weeks-${group.id}`} name="weeks" type="number" min={1} max={52} defaultValue={6} />
                </div>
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
          <ActionForm action={createGroupStateAction} className="flex flex-wrap items-end gap-3" submitLabel={t("createGroup")}>
            <div className="flex min-w-56 flex-1 flex-col gap-1">
              <Label htmlFor="group-name">{t("groupName")}</Label>
              <Input id="group-name" name="name" required />
            </div>
            <Select name="locale" defaultValue="zh-Hant" className="w-auto" aria-label={tc("language")}>
              <option value="zh-Hant">繁體中文</option>
              <option value="en">English</option>
            </Select>
            <label className="flex min-h-11 items-center gap-1.5 text-body">
              <Checkbox name="rightnow" />
              {t("rightnowAccess")}
            </label>
          </ActionForm>
        </CardContent>
      </Card>
    </div>
  );
}
