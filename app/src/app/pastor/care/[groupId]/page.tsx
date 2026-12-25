import Link from "next/link";
import { notFound } from "next/navigation";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { ActionButton, ActionForm } from "@/components/care/action-form";
import { CareBriefCard } from "@/components/care/care-brief-card";
import { PulseTrend } from "@/components/care/pulse-trend";
import { CareUnavailable } from "@/components/care/unavailable";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input, Label } from "@/components/ui/input";
import { getPastorGroupCare } from "@/lib/care/service";
import type { FollowUpStatus } from "@/lib/care/types";
import {
  GROWTH_MIN_COHORT,
  LEADER_WELLBEING_MIN_RESPONDENTS,
  type GrowthDimension,
} from "@/lib/care/wellbeing";
import { getPastorWellbeingView, WellbeingUnavailableError } from "@/lib/care/wellbeing-service";
import { getRepo } from "@/lib/data";
import { requireGroupAccess, requireRole } from "@/lib/supabase/guards";
import { ConsentGate } from "@/components/pilot/consent-gate";
import { PILOT_CONSENT_VERSION } from "@/lib/pilot/consent";
import { AccessError } from "@/lib/services";
import { tagLabel } from "@/lib/taxonomy";
import { createHubFollowUpStateAction, setHubFollowUpStatusStateAction } from "../actions";

const GROWTH_DIMENSIONS: readonly GrowthDimension[] = ["walk", "prayer", "fellowship", "peace"];

function formatScore(score: number): string {
  return String(Math.round(score * 10) / 10);
}

export default async function PastorGroupCarePage({ params }: { params: Promise<{ groupId: string }> }) {
  const { groupId } = await params;
  const repo = getRepo();
  const user = await requireRole("pastor", repo);
  const staffConsent = repo.getStaffConsent ? await repo.getStaffConsent(user, PILOT_CONSENT_VERSION) : true;
  if (!staffConsent) return <ConsentGate />;
  await requireGroupAccess(user, groupId, repo, "pastor");
  if (!repo.care) return <CareUnavailable />;
  const data = await getPastorGroupCare(user, groupId, repo).catch((e) => {
    if (e instanceof AccessError) notFound();
    throw e;
  });
  let wellbeing: Awaited<ReturnType<typeof getPastorWellbeingView>> | null = null;
  if (repo.wellbeing) {
    try {
      wellbeing = await getPastorWellbeingView(user, repo, groupId);
    } catch (e) {
      if (e instanceof WellbeingUnavailableError) wellbeing = null;
      else if (e instanceof AccessError) notFound();
      else throw e;
    }
  }
  const t = await getTranslations("pastorCare");
  const tc = await getTranslations("care");
  const format = await getFormatter();
  const locale = await getLocale();
  const statusLabel = (status: FollowUpStatus) => {
    if (status === "done") return t("done");
    if (status === "contacted") return t("contacted");
    return t("open");
  };
  const followUps = data.timeline.filter((p) => p.evidence.kind === "follow_up" && !p.redacted);

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8" data-testid="pastor-group-care">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link href="/pastor/care" className="inline-flex min-h-6 items-center text-body text-muted-foreground hover:underline">
            ← {t("back")}
          </Link>
          <h1 className="text-heading font-bold">{data.group.name}</h1>
          <p className="text-body text-muted-foreground">{data.leaderName ?? t("leaderFallback")}</p>
        </div>
      </div>

      <div data-testid="pastor-care-brief">
        <CareBriefCard analysis={data.analysis} title={t("groupBriefTitle")} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t("trendTitle")}</CardTitle>
          <CardDescription>{t("trendHint")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <PulseTrend weeks={data.trend} />
          <p className="text-compact text-muted-foreground">{t("aggregateNote")}</p>
        </CardContent>
      </Card>

      {wellbeing ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card data-testid="pastor-wellbeing-card">
            <CardHeader>
              <CardTitle>{t("wellbeing.title")}</CardTitle>
              <CardDescription>{t("wellbeing.hint")}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <section className="flex flex-col gap-2" data-testid="pastor-wellbeing-shared">
                <h3 className="text-body font-medium">{t("wellbeing.sharedTitle")}</h3>
                {wellbeing.sharedAssessments.length === 0 ? (
                  <p className="text-body text-muted-foreground">{t("wellbeing.sharedEmpty")}</p>
                ) : (
                  <ul className="flex flex-col divide-y text-body">
                    {wellbeing.sharedAssessments.map((assessment, index) => (
                      <li
                        key={`${assessment.submittedAt}-${index}`}
                        className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 first:pt-0 last:pb-0"
                      >
                        <span className="font-medium">
                          {t("wellbeing.score", { score: formatScore(assessment.score) })}
                        </span>
                        <span className="text-compact text-muted-foreground">
                          {format.dateTime(new Date(assessment.submittedAt), { dateStyle: "medium" })}
                        </span>
                        <span className="text-compact text-muted-foreground">{t("wellbeing.sharedBy")}</span>
                      </li>
                    ))}
                  </ul>
                )}
                <p className="text-compact text-muted-foreground">{t("wellbeing.sharedNote")}</p>
              </section>

              <section className="flex flex-col gap-2" data-testid="pastor-wellbeing-aggregate">
                <h3 className="text-body font-medium">{t("wellbeing.aggregateTitle")}</h3>
                {wellbeing.churchAggregate.suppressed ? (
                  <p className="text-body text-muted-foreground">
                    {t("wellbeing.aggregateSuppressed", {
                      min: LEADER_WELLBEING_MIN_RESPONDENTS,
                      count: wellbeing.churchAggregate.respondents,
                    })}
                  </p>
                ) : (
                  <p className="text-body font-medium">
                    {t("wellbeing.aggregateValue", {
                      score: formatScore(wellbeing.churchAggregate.averageScore),
                      count: wellbeing.churchAggregate.respondents,
                    })}
                  </p>
                )}
                <p className="text-compact text-muted-foreground">
                  {t("wellbeing.aggregateNote", { min: LEADER_WELLBEING_MIN_RESPONDENTS })}
                </p>
              </section>
            </CardContent>
          </Card>

          <Card data-testid="pastor-growth-card">
            <CardHeader>
              <CardTitle>{t("growth.title")}</CardTitle>
              <CardDescription>{t("growth.hint")}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {wellbeing.growth.suppressed ? (
                <p className="text-body text-muted-foreground">
                  {t("growth.suppressed", {
                    min: GROWTH_MIN_COHORT,
                    count: wellbeing.growth.checkins,
                  })}
                </p>
              ) : (
                <>
                  <p className="text-compact text-muted-foreground">
                    {t("growth.checkins", { count: wellbeing.growth.checkins })}
                  </p>
                  {wellbeing.growth.dimensions && (
                    <div className="flex flex-col gap-1" data-testid="pastor-growth-dimensions">
                      <h3 className="text-body font-medium">{t("growth.dimensionsTitle")}</h3>
                      <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-body">
                        {GROWTH_DIMENSIONS.map((dimension) => (
                          <div key={dimension} className="flex items-center justify-between gap-2">
                            <dt>{tc(`pulse.dimensions.${dimension}`)}</dt>
                            <dd className="tabular-nums">{formatScore(wellbeing.growth.dimensions![dimension])}</dd>
                          </div>
                        ))}
                      </dl>
                    </div>
                  )}
                  <div className="flex flex-col gap-1" data-testid="pastor-growth-themes">
                    <h3 className="text-body font-medium">{t("growth.themesTitle")}</h3>
                    {wellbeing.growth.themes.length === 0 ? (
                      <p className="text-body text-muted-foreground">{t("growth.themesEmpty")}</p>
                    ) : (
                      <p className="text-body">
                        {wellbeing.growth.themes
                          .slice(0, 5)
                          .map((theme) => `${tagLabel(theme.tag, locale)} ${theme.count}`)
                          .join(" · ")}
                      </p>
                    )}
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </div>
      ) : (
        <Card data-testid="pastor-wellbeing-card">
          <CardHeader>
            <CardTitle>{t("wellbeing.title")}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-body text-muted-foreground">{t("wellbeing.demoOnly")}</p>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card data-testid="pastor-timeline">
          <CardHeader>
            <CardTitle>{t("sharedTitle")}</CardTitle>
            <CardDescription>{t("sharedHint")}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {data.timeline.length === 0 ? (
              <p className="text-body text-muted-foreground">{t("timelineEmpty")}</p>
            ) : (
              <ul className="flex flex-col divide-y text-body">
                {data.timeline.map((p) => {
                  const e = p.evidence;
                  if (p.redacted) {
                    return (
                      <li key={e.id} className="my-2 rounded-md bg-destructive/5 p-3" data-testid="safety-flag">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="destructive">{t("safetyFlag")}</Badge>
                          <span className="text-compact text-muted-foreground">{e.occurredAt.slice(0, 10)}</span>
                        </div>
                        <p className="mt-1 text-muted-foreground">{t("safetyFlagBody")}</p>
                      </li>
                    );
                  }
                  return (
                    <li key={e.id} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="text-compact text-muted-foreground">{tc(`kinds.${e.kind}`)}</span>
                        <span className="text-compact text-muted-foreground">{e.occurredAt.slice(0, 10)}</span>
                        {p.displayName && <span className="font-medium">{p.displayName}</span>}
                        {e.kind === "follow_up" && (
                          <span className="text-compact font-medium">{statusLabel(e.status)}</span>
                        )}
                      </div>
                      {e.kind === "checkin" && p.body && <p>{p.body}</p>}
                      {e.kind === "prayer" && <p>{p.body}</p>}
                      {e.kind === "care_note" && (
                        <>
                          <p className="font-medium">{e.title}</p>
                          <p>{p.body}</p>
                        </>
                      )}
                      {e.kind === "follow_up" && (
                        <>
                          <p className="font-medium">{e.title}</p>
                          <p className="text-muted-foreground">{e.dueAt.slice(0, 10)}</p>
                        </>
                      )}
                      {e.kind === "event" && (
                        <>
                          <p className="font-medium">{e.title}</p>
                          <p className="text-muted-foreground">{e.location}</p>
                        </>
                      )}
                      {e.kind === "attendance" && (
                        <>
                          <p className="font-medium">{e.eventName}</p>
                          <p className="text-muted-foreground">
                            {e.attended}
                            {e.invited != null ? ` / ${e.invited}` : ""}
                          </p>
                        </>
                      )}
                      {e.kind === "support_request" && (
                        <>
                          <p className="font-medium">{e.leaderName}</p>
                          {p.body && <p>{p.body}</p>}
                        </>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>

        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle>{t("themesTitle")}</CardTitle>
              <CardDescription>{t("themesHint")}</CardDescription>
            </CardHeader>
            <CardContent>
              {data.analysis.themes.length === 0 ? (
                <p className="text-body text-muted-foreground">{t("themesEmpty")}</p>
              ) : (
                <p className="text-body">
                  {data.analysis.themes
                    .map((theme) => `${tagLabel(theme.tag, data.group.locale)} ${theme.count}`)
                    .join(" · ")}
                </p>
              )}
            </CardContent>
          </Card>

          <Card data-testid="pastor-follow-ups">
            <CardHeader>
              <CardTitle>{t("followUpsTitle")}</CardTitle>
              <CardDescription>{t("followUpsHint")}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {followUps.length === 0 ? (
                <p className="text-body text-muted-foreground">{t("followUpsEmpty")}</p>
              ) : (
                <ul className="flex flex-col divide-y text-body">
                  {followUps.map((p) => {
                    if (p.evidence.kind !== "follow_up") return null;
                    const e = p.evidence;
                    return (
                      <li key={e.id} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0" data-testid={`follow-up-row-${e.id}`}>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium">{e.title}</span>
                          {e.subject && <span className="text-muted-foreground">{e.subject}</span>}
                          <span className="text-compact font-medium" data-testid={`follow-up-status-${e.id}`}>
                            {statusLabel(e.status)}
                          </span>
                        </div>
                        <span className="text-compact text-muted-foreground">{e.dueAt.slice(0, 10)}</span>
                        <div className="flex flex-wrap items-start gap-2" data-testid={`follow-up-actions-${e.id}`}>
                          {e.status === "open" && (
                            <ActionButton
                              action={setHubFollowUpStatusStateAction.bind(null, e.id, "contacted")}
                              label={t("markContacted")}
                              variant="outline"
                              size="sm"
                              testId={`follow-up-mark-contacted-${e.id}`}
                            />
                          )}
                          {e.status !== "done" && (
                            <ActionButton
                              action={setHubFollowUpStatusStateAction.bind(null, e.id, "done")}
                              label={t("markDone")}
                              variant="outline"
                              size="sm"
                              testId={`follow-up-mark-done-${e.id}`}
                            />
                          )}
                          {e.status !== "open" && (
                            <ActionButton
                              action={setHubFollowUpStatusStateAction.bind(null, e.id, "open")}
                              label={t("reopen")}
                              variant="outline"
                              size="sm"
                              testId={`follow-up-reopen-${e.id}`}
                            />
                          )}
                        </div>
                        {e.statusHistory.length > 0 && (
                          <div
                            data-testid={`follow-up-trail-${e.id}`}
                            className="mt-1 rounded-md border bg-muted/30 px-4 py-2"
                          >
                            <p className="text-compact font-medium">{t("statusHistory")}</p>
                            <ol className="mt-1 flex flex-col gap-1 text-compact text-muted-foreground">
                              {e.statusHistory.map((entry) => {
                                const name = entry.byName?.trim() || null;
                                let roleLabel: string | null = null;
                                if (entry.byRole === "leader") roleLabel = tc("staffRole.leader");
                                else if (entry.byRole === "pastor") roleLabel = tc("staffRole.pastor");
                                const actor = name && roleLabel ? `${name} (${roleLabel})` : name || roleLabel;
                                return (
                                  <li key={`${entry.status}-${entry.at}`} className="break-words">
                                    <span className="font-medium text-foreground">{statusLabel(entry.status)}</span>
                                    {" · "}
                                    {actor && (
                                      <>
                                        {actor}
                                        {" · "}
                                      </>
                                    )}
                                    {format.dateTime(new Date(entry.at), { dateStyle: "medium", timeStyle: "short" })}
                                  </li>
                                );
                              })}
                            </ol>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
              <ActionForm
                action={createHubFollowUpStateAction}
                className="rounded-lg bg-muted/40 p-3"
                testId="pastor-follow-up-form"
                submitLabel={t("add")}
                size="sm"
              >
                <input type="hidden" name="groupId" value={data.group.id} />
                <p className="text-body font-medium">{t("addFollowUp")}</p>
                <Label htmlFor="pastor-fu-title">{t("followUpTitle")}</Label>
                <Input id="pastor-fu-title" name="title" required maxLength={120} />
                <Label htmlFor="pastor-fu-subject">{t("followUpSubject")}</Label>
                <Input id="pastor-fu-subject" name="subject" maxLength={60} />
                <Label htmlFor="pastor-fu-due">{t("followUpDue")}</Label>
                <Input id="pastor-fu-due" name="due_at" type="date" required />
                <label className="flex min-h-11 items-center gap-2 text-body">
                  <Checkbox name="share_with_pastor" defaultChecked />
                  {t("sharePastor")}
                </label>
              </ActionForm>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t("teachingTitle")}</CardTitle>
              <CardDescription>{t("teachingHint")}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3 text-body">
              <p>{t("allowedResources", { allowed: data.resourceStats.allowed, total: data.resourceStats.total })}</p>
              <div className="flex flex-wrap items-center gap-4">
                <Link className={buttonVariants({ size: "sm" })} href="/pastor">
                  {t("openCatalog")}
                </Link>
                {data.latestSeason && (
                  <Link className="text-body font-medium text-primary underline underline-offset-4" href={`/leader/seasons/${data.latestSeason.id}`}>
                    {t("openPlanning")}
                  </Link>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <p className="text-compact text-muted-foreground">{t("privacyNote")}</p>
    </div>
  );
}
