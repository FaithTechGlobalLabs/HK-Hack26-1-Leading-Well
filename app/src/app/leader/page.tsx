import Link from "next/link";
import { Library, Plus, Users } from "lucide-react";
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

const MONOGRAM_TONES = [
  "bg-[linear-gradient(135deg,oklch(0.606_0.25_292),oklch(0.62_0.24_330))] text-white shadow-[0_6px_16px_-6px_oklch(0.606_0.25_292/0.6)]",
  "bg-[linear-gradient(135deg,oklch(0.56_0.16_160),oklch(0.62_0.15_190))] text-white shadow-[0_6px_16px_-6px_oklch(0.56_0.16_160/0.55)]",
  "bg-[linear-gradient(135deg,oklch(0.66_0.16_65),oklch(0.66_0.16_35))] text-white shadow-[0_6px_16px_-6px_oklch(0.66_0.16_65/0.55)]",
  "bg-[linear-gradient(135deg,oklch(0.58_0.2_300),oklch(0.6_0.2_265))] text-white shadow-[0_6px_16px_-6px_oklch(0.58_0.2_300/0.55)]",
];

function initials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "G";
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

export default async function LeaderPage() {
  const repo = getRepo();
  const user = await requireRole("leader", repo);
  const staffConsent = repo.getStaffConsent ? await repo.getStaffConsent(user, PILOT_CONSENT_VERSION) : true;
  if (!staffConsent) return <ConsentGate />;
  const t = await getTranslations("leader");
  const tc = await getTranslations("common");
  const tCare = await getTranslations("care");
  const tPilot = await getTranslations("pilot");
  const tResources = await getTranslations("resourceLibrary");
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
    return digest ? [{ groupId: group.id, groupName: group.name, digest }] : [];
  });

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
      <PageMasthead
        title={t("title")}
        lede={t("subtitle")}
        icon={<Users className="size-5" />}
        actions={
          <>
            <Link
              href="/leader/resources"
              className={buttonVariants({ variant: "outline" })}
              data-testid="leader-resources-entry"
            >
              <Library className="size-4" aria-hidden />
              {tResources("entryLabel")}
            </Link>
            {digestGroups.length > 0 && <WeeklyDigestCopy groups={digestGroups} />}
          </>
        }
      />

      {surveyPhase && (
        <Card data-testid="pilot-survey-card" className="bg-accent/60 ring-1 ring-primary/15">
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

      {data.length === 0 && <p className="rounded-[12px] bg-card p-6 text-center text-body text-ink-soft ring-1 ring-rule">{t("noGroups")}</p>}
      {!repo.care && <p className="text-body text-ink-soft">{tCare("unavailableShort")}</p>}

      <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
        <div className="flex min-w-0 flex-col gap-5 lg:col-span-8">
          {data.map(({ group, seasons }) => {
            const snapshot = snapshotByGroup.get(group.id)?.analysis;
            const digest = snapshotByGroup.get(group.id)?.digest;
            return (
              <Card key={group.id} data-testid="group-card">
                <CardHeader className="p-5 pb-4 sm:p-6 sm:pb-4">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="flex min-w-0 items-start gap-3">
                      <span
                        aria-hidden
                        className={`grid size-12 shrink-0 place-items-center rounded-[14px] font-display text-title font-semibold ${toneFor(group.name)}`}
                      >
                        {initials(group.name)}
                      </span>
                      <div className="min-w-0">
                        <CardTitle className="text-fluid-display text-balance [overflow-wrap:anywhere]">{group.name}</CardTitle>
                        <CardDescription className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                          <span>{group.locale === "en" ? "English" : "繁體中文"}</span>
                          <span aria-hidden className="text-ink-soft/40">
                            ·
                          </span>
                          <span>{group.has_rightnow_access ? t("rightnowYes") : t("rightnowNo")}</span>
                        </CardDescription>
                      </div>
                    </div>
                    {snapshot && (
                      <div className="flex flex-wrap items-center gap-2">
                        <SeverityBadge severity={snapshot.severity} />
                        <Link className={buttonVariants({ size: "sm" })} href={`/leader/care/${group.id}`} data-testid="open-care-hub">
                          {tCare("openCareHub")}
                        </Link>
                      </div>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="flex flex-col gap-5 p-5 pt-0 sm:p-6 sm:pt-0">
                  {snapshot && (
                    <div
                      className={`flex flex-col gap-2.5 rounded-[16px] p-4 ${
                        snapshot.severity === "crisis" ? "bg-crisis-wash/70 ring-1 ring-crisis/20" : "bg-accent/60 ring-1 ring-primary/10"
                      }`}
                      data-testid="care-snapshot"
                    >
                      <p className="text-compact leading-relaxed text-ink">{localized(snapshot.summary, locale === "en" ? "en" : "zh-Hant")}</p>
                      <dl className="flex flex-wrap gap-x-6 gap-y-1 text-compact text-ink-soft">
                        <div className="flex items-baseline gap-1.5">
                          <dt>{tCare("stats.checkins")}</dt>
                          <dd className="font-semibold tabular-nums text-ink">{snapshot.stats.checkins}</dd>
                        </div>
                        <div className="flex items-baseline gap-1.5">
                          <dt>{tCare("stats.openFollowUps")}</dt>
                          <dd className="font-semibold tabular-nums text-ink">{snapshot.stats.openFollowUps}</dd>
                        </div>
                        <div className="flex items-baseline gap-1.5">
                          <dt>{tCare("stats.overdueFollowUps")}</dt>
                          <dd className={`font-semibold tabular-nums ${snapshot.stats.overdueFollowUps > 0 ? "text-warning" : "text-ink"}`}>
                            {snapshot.stats.overdueFollowUps}
                          </dd>
                        </div>
                      </dl>
                    </div>
                  )}
                  {digest && <WeeklyActionList groupId={group.id} digest={digest} />}
                  <div className="flex flex-col gap-2">
                    {seasons.length === 0 ? (
                      <p className="text-body text-ink-soft">{t("noSeasons")}</p>
                    ) : (
                      <ul className="flex flex-col divide-y divide-rule border-y border-rule">
                        {seasons.map((s) => (
                          <li key={s.id} className="flex flex-wrap items-center gap-3 py-3">
                            <div className="mr-auto min-w-0">
                              <p className="truncate text-body font-medium text-ink">{s.name}</p>
                              <p className="text-compact tabular-nums text-ink-soft">
                                {t("weeks", { n: s.target_weeks })} · {t("responses", { n: s.responses })} · {t(`status.${s.status}`)}
                              </p>
                            </div>
                            <Link
                              className="inline-flex min-h-10 items-center text-body font-medium text-primary underline-offset-4 transition-colors duration-150 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                              href={`/leader/seasons/${s.id}`}
                            >
                              {t("openDashboard")}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <div className="flex flex-col gap-3 border-t border-rule pt-4">
                    <ActionForm
                      action={createSeasonStateAction.bind(null, group.id)}
                      className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end"
                      submitLabel={t("createSeason")}
                      submitClassName="w-full sm:w-auto"
                      inline
                    >
                      <div className="flex min-w-0 flex-col gap-1 sm:min-w-36 sm:flex-1 sm:basis-48">
                        <Label htmlFor={`season-${group.id}`}>{t("newSeason")}</Label>
                        <Input id={`season-${group.id}`} name="name" placeholder={t("seasonPlaceholder")} required />
                      </div>
                      <div className="flex w-full flex-col gap-1 sm:w-24">
                        <Label htmlFor={`weeks-${group.id}`}>{t("targetWeeks")}</Label>
                        <Input id={`weeks-${group.id}`} name="weeks" type="number" min={1} max={52} defaultValue={6} />
                      </div>
                    </ActionForm>
                    <div className="border-t border-rule/70 pt-3">
                    <ActionForm
                      action={updateGroupStateAction.bind(null, group.id)}
                      className="flex flex-col items-start gap-2 text-body sm:flex-row sm:flex-wrap sm:items-center sm:gap-3"
                      submitLabel={tc("save")}
                      submitClassName="w-full sm:w-auto"
                      variant="outline"
                      size="sm"
                      inline
                    >
                      <Label htmlFor={`locale-${group.id}`} className="sr-only">
                        {tc("language")}
                      </Label>
                      <Select
                        id={`locale-${group.id}`}
                        name="locale"
                        defaultValue={group.locale}
                        className="h-10 w-auto min-w-28 max-w-full"
                        aria-label={tc("language")}
                      >
                        <option value="zh-Hant">繁體中文</option>
                        <option value="en">English</option>
                      </Select>
                      <label className="flex min-h-11 items-center gap-2">
                        <Checkbox name="rightnow" defaultChecked={group.has_rightnow_access} />
                        {t("rightnowAccess")}
                      </label>
                    </ActionForm>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        <div className="w-full lg:col-span-4 lg:sticky lg:top-20">
          <Card>
            <CardHeader className="flex flex-row items-center gap-2 p-4 pb-2 sm:p-5 sm:pb-2">
              <span className="grid size-7 place-items-center rounded-[8px] bg-accent text-primary" aria-hidden>
                <Plus className="size-4" />
              </span>
              <CardTitle>{t("newGroup")}</CardTitle>
            </CardHeader>
            <CardContent className="p-4 pt-2 sm:p-5 sm:pt-2">
              <ActionForm
                action={createGroupStateAction}
                className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end"
                submitLabel={t("createGroup")}
                submitClassName="w-full sm:w-auto"
                inline
              >
                <div className="flex min-w-0 flex-1 flex-col gap-1 sm:basis-56">
                  <Label htmlFor="group-name">{t("groupName")}</Label>
                  <Input id="group-name" name="name" required />
                </div>
                <div className="flex w-full flex-col gap-1 sm:w-40">
                  <Label htmlFor="group-locale" className="sr-only">
                    {tc("language")}
                  </Label>
                  <Select id="group-locale" name="locale" defaultValue="zh-Hant" className="w-full" aria-label={tc("language")}>
                    <option value="zh-Hant">繁體中文</option>
                    <option value="en">English</option>
                  </Select>
                </div>
                <label className="flex min-h-11 items-center gap-2 text-body sm:w-auto sm:pb-2">
                  <Checkbox name="rightnow" />
                  {t("rightnowAccess")}
                </label>
              </ActionForm>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
