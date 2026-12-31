import Link from "next/link";
import { notFound } from "next/navigation";
import { HeartPulse } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { ActionForm } from "@/components/care/action-form";
import { CareBriefCard } from "@/components/care/care-brief-card";
import { GroupJourney } from "@/components/care/group-journey";
import { PulseTrend } from "@/components/care/pulse-trend";
import { SeverityBadge } from "@/components/care/severity-badge";
import { CareUnavailable } from "@/components/care/unavailable";
import { FollowUpStatusControls } from "@/components/care/follow-up-status-controls";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { MobileCollapse } from "@/components/ui/mobile-collapse";
import { SectionNav } from "@/components/ui/section-nav";
import { Checkbox } from "@/components/ui/checkbox";
import { Input, Label } from "@/components/ui/input";
import { PageMasthead } from "@/components/ui/page-masthead";
import { getPastorGroupCare } from "@/lib/care/service";
import { prayerSeverityOf, type FollowUpStatus, type FollowUpStatusChange } from "@/lib/care/types";
import { getRepo } from "@/lib/data";
import { requireGroupAccess, requireRole } from "@/lib/supabase/guards";
import { ConsentGate } from "@/components/pilot/consent-gate";
import { PILOT_CONSENT_VERSION } from "@/lib/pilot/consent";
import { AccessError } from "@/lib/services";
import { tagLabel } from "@/lib/taxonomy";
import { createHubFollowUpStateAction, setHubFollowUpStatusStateAction } from "../actions";

function hkDateAfter48Hours(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Hong_Kong" }).format(
    new Date(Date.now() + 48 * 3600 * 1000),
  );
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
  const t = await getTranslations("pastorCare");
  const tc = await getTranslations("care");
  const format = await getFormatter();
  const defaultFollowUpDue = hkDateAfter48Hours();
  const statusLabel = (status: FollowUpStatus) => {
    if (status === "done") return t("done");
    if (status === "contacted") return t("contacted");
    return t("open");
  };
  const actorLabel = (entry: FollowUpStatusChange) => {
    const name = entry.byName?.trim() || null;
    let roleLabel: string | null = null;
    if (entry.byRole === "leader") roleLabel = tc("staffRole.leader");
    else if (entry.byRole === "pastor") roleLabel = tc("staffRole.pastor");
    return name && roleLabel ? `${name} (${roleLabel})` : name || roleLabel;
  };
  const followUps = data.timeline.filter((p) => p.evidence.kind === "follow_up" && !p.redacted);

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-4 py-6 sm:gap-6 sm:px-6 sm:py-8" data-testid="pastor-group-care">
      <PageMasthead
        back={{ href: "/pastor/care", label: t("back") }}
        icon={<HeartPulse className="size-5" />}
        title={data.group.name}
        lede={data.leaderName ?? t("leaderFallback")}
      />

      <SectionNav
        items={[
          { href: "#brief", label: t("groupBriefTitle") },
          { href: "#journey", label: tc("journey.title") },
          { href: "#shared", label: t("sharedTitle") },
          { href: "#trend", label: t("trendTitle") },
          { href: "#tools", label: t("moreTools") },
        ]}
      />

      <div id="brief" data-testid="pastor-care-brief" className="scroll-mt-28">
        <CareBriefCard analysis={data.analysis} title={t("groupBriefTitle")} />
      </div>

      <div id="journey" className="scroll-mt-28">
        <GroupJourney journey={data.journey} />
      </div>

      <Card id="trend" className="scroll-mt-28">
        <CardHeader>
          <CardTitle>{t("trendTitle")}</CardTitle>
          <CardDescription>{t("trendHint")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <PulseTrend weeks={data.trend} />
          <p className="text-compact text-ink-soft">{t("aggregateNote")}</p>
        </CardContent>
      </Card>

      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-12 lg:items-start">
        <MobileCollapse title={t("moreTools")} className="order-2 scroll-mt-28 lg:order-none lg:col-span-5 lg:col-start-8 lg:row-start-1">
        <div className="flex flex-col gap-5">
          <Card>
            <CardHeader>
              <CardTitle>{t("themesTitle")}</CardTitle>
              <CardDescription>{t("themesHint")}</CardDescription>
            </CardHeader>
            <CardContent>
              {data.analysis.themes.length === 0 ? (
                <p className="text-body text-ink-soft">{t("themesEmpty")}</p>
              ) : (
                <p className="flex flex-wrap gap-x-3 gap-y-1 text-body text-ink">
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
                <p className="text-body text-ink-soft">{t("followUpsEmpty")}</p>
              ) : (
                <ul className="flex flex-col divide-y divide-rule text-body">
                  {followUps.map((p) => {
                    if (p.evidence.kind !== "follow_up") return null;
                    const e = p.evidence;
                    return (
                      <li key={e.id} className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0" data-testid={`follow-up-row-${e.id}`}>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium text-ink">{e.title}</span>
                          {e.subject && <span className="text-ink-soft">{e.subject}</span>}
                          <span
                            id={`follow-up-status-${e.id}`}
                            tabIndex={-1}
                            className="rounded-sm text-compact font-medium text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                            data-testid={`follow-up-status-${e.id}`}
                          >
                            {statusLabel(e.status)}
                          </span>
                        </div>
                        <span className="text-compact tabular-nums text-ink-soft">{e.dueAt.slice(0, 10)}</span>
                        <FollowUpStatusControls
                          followUpId={e.id}
                          status={e.status}
                          focusTargetId={`follow-up-status-${e.id}`}
                          actor={e.statusHistory.length ? actorLabel(e.statusHistory[e.statusHistory.length - 1]) : null}
                          labels={{
                            status: {
                              open: statusLabel("open"),
                              contacted: statusLabel("contacted"),
                              done: statusLabel("done"),
                            },
                            markContacted: t("markContacted"),
                            markDone: t("markDone"),
                            reopen: t("reopen"),
                          }}
                          actions={{
                            contacted: setHubFollowUpStatusStateAction.bind(null, e.id, "contacted"),
                            done: setHubFollowUpStatusStateAction.bind(null, e.id, "done"),
                            open: setHubFollowUpStatusStateAction.bind(null, e.id, "open"),
                          }}
                        />
                        {e.statusHistory.length > 0 && (
                          <div
                            data-testid={`follow-up-trail-${e.id}`}
                            className="mt-1 rounded-[10px] bg-paper-deep/50 px-4 py-2 ring-1 ring-rule/70"
                          >
                            <p className="text-compact font-medium text-ink">{t("statusHistory")}</p>
                            <ol className="mt-1 flex flex-col gap-1 text-compact text-ink-soft">
                              {e.statusHistory.map((entry) => {
                                const actor = actorLabel(entry);
                                return (
                                  <li key={`${entry.status}-${entry.at}`} className="[overflow-wrap:anywhere]">
                                    <span className="font-medium text-ink">{statusLabel(entry.status)}</span>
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
                className="rounded-[10px] bg-paper-deep/50 p-3"
                testId="pastor-follow-up-form"
                submitLabel={t("add")}
                size="sm"
              >
                <input type="hidden" name="groupId" value={data.group.id} />
                <p className="text-body font-medium text-ink">{t("addFollowUp")}</p>
                <Label htmlFor="pastor-fu-title">{t("followUpTitle")}</Label>
                <Input id="pastor-fu-title" name="title" maxLength={120} />
                <Label htmlFor="pastor-fu-subject">{t("followUpSubject")}</Label>
                <Input id="pastor-fu-subject" name="subject" maxLength={60} />
                <Label htmlFor="pastor-fu-due">{t("followUpDue")}</Label>
                <Input id="pastor-fu-due" name="due_at" type="date" defaultValue={defaultFollowUpDue} />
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
              <p className="text-ink-soft">{t("allowedResources", { allowed: data.resourceStats.allowed, total: data.resourceStats.total })}</p>
              <div className="flex flex-wrap items-center gap-4">
                <Link className={buttonVariants({ size: "sm" })} href="/pastor">
                  {t("openCatalog")}
                </Link>
                {data.latestSeason && (
                  <Link
                    className="text-body font-medium text-primary underline decoration-transparent underline-offset-4 transition-colors hover:decoration-primary"
                    href={`/leader/seasons/${data.latestSeason.id}`}
                  >
                    {t("openPlanning")}
                  </Link>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
        </MobileCollapse>

        <div className="order-1 lg:order-none lg:col-span-7 lg:col-start-1 lg:row-start-1">
          <Card id="shared" data-testid="pastor-timeline" className="scroll-mt-28">
            <CardHeader>
              <CardTitle>{t("sharedTitle")}</CardTitle>
              <CardDescription>{t("sharedHint")}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {data.timeline.length === 0 ? (
                <p className="text-body text-ink-soft">{t("timelineEmpty")}</p>
              ) : (
                <ul className="defer-render flex flex-col divide-y divide-rule text-body">
                  {data.timeline.map((p) => {
                    const e = p.evidence;
                    if (p.redacted) {
                      return (
                        <li
                          key={e.id}
                          className="my-2 rounded-[10px] bg-crisis-wash px-3 py-2.5 ring-1 ring-crisis/30"
                          data-testid="safety-flag"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge variant="destructive">{t("safetyFlag")}</Badge>
                            <span className="text-compact tabular-nums text-ink-soft">{e.occurredAt.slice(0, 10)}</span>
                          </div>
                          <p className="mt-1 text-ink-soft">{t("safetyFlagBody")}</p>
                        </li>
                      );
                    }
                    const prayerTier = e.kind === "prayer" ? prayerSeverityOf(e) : "none";
                    return (
                      <li key={e.id} className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                          <span className="rounded-[6px] bg-paper-deep px-1.5 py-0.5 text-compact leading-tight font-medium text-ink-soft">
                            {tc(`kinds.${e.kind}`)}
                          </span>
                          <span className="text-compact tabular-nums text-ink-soft">{e.occurredAt.slice(0, 10)}</span>
                          {p.displayName && <span className="font-medium text-ink">{p.displayName}</span>}
                          {e.kind === "follow_up" && <span className="text-compact font-medium text-primary">{statusLabel(e.status)}</span>}
                        </div>
                        {e.kind === "checkin" && p.body && <p className="text-ink">{p.body}</p>}
                        {e.kind === "prayer" && (
                          <>
                            {prayerTier !== "none" && (
                              <div>
                                <SeverityBadge severity={prayerTier} />
                              </div>
                            )}
                            <p className="text-ink">{p.body}</p>
                          </>
                        )}
                        {e.kind === "care_note" && (
                          <>
                            <p className="font-medium text-ink">{e.title}</p>
                            <p className="text-ink">{p.body}</p>
                          </>
                        )}
                        {e.kind === "follow_up" && (
                          <>
                            <p className="font-medium text-ink">{e.title}</p>
                            <p className="text-compact tabular-nums text-ink-soft">{e.dueAt.slice(0, 10)}</p>
                          </>
                        )}
                        {e.kind === "event" && (
                          <>
                            <p className="font-medium text-ink">{e.title}</p>
                            <p className="text-ink-soft">{e.location}</p>
                          </>
                        )}
                        {e.kind === "attendance" && (
                          <>
                            <p className="font-medium text-ink">{e.eventName}</p>
                            <p className="tabular-nums text-ink-soft">
                              {e.attended}
                              {e.invited != null ? ` / ${e.invited}` : ""}
                            </p>
                          </>
                        )}
                        {e.kind === "support_request" && (
                          <>
                            <p className="font-medium text-ink">{e.leaderName}</p>
                            {p.body && <p className="text-ink">{p.body}</p>}
                          </>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <p className="text-compact text-ink-soft">{t("privacyNote")}</p>
    </div>
  );
}
