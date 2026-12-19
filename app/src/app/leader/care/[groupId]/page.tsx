import Link from "next/link";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { getLocale, getTranslations } from "next-intl/server";
import { CareBriefCard } from "@/components/care/care-brief-card";
import { PrayButton } from "@/components/care/pray-button";
import { PrayerForm } from "@/components/care/prayer-form";
import { PulseForm } from "@/components/care/pulse-form";
import { PulseTrend } from "@/components/care/pulse-trend";
import { CareUnavailable } from "@/components/care/unavailable";
import { CopyButton } from "@/components/copy-button";
import { SubmitButton } from "@/components/submit-button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input, Label, Textarea } from "@/components/ui/input";
import { getLeaderGroupCare } from "@/lib/care/service";
import { getRepo } from "@/lib/data";
import { siteOrigin } from "@/lib/page-auth";
import { requireGroupAccess, requireRole } from "@/lib/supabase/guards";
import { ConsentGate } from "@/components/pilot/consent-gate";
import { PILOT_CONSENT_VERSION } from "@/lib/pilot/consent";
import { AccessError } from "@/lib/services";
import { isZh } from "@/lib/taxonomy";
import {
  createCareNoteFormAction,
  createFollowUpFormAction,
  prayForGroupRequestAction,
  requestSupportFormAction,
  resolveSupportRequestFormAction,
  setFollowUpStatusFormAction,
  setPrayerStatusFormAction,
  submitLeaderCheckinAction,
  submitLeaderPrayerAction,
} from "../actions";

export default async function LeaderCarePage({ params }: { params: Promise<{ groupId: string }> }) {
  const { groupId } = await params;
  const repo = getRepo();
  const user = await requireRole("leader", repo);
  const staffConsent = repo.getStaffConsent ? await repo.getStaffConsent(user, PILOT_CONSENT_VERSION) : true;
  if (!staffConsent) return <ConsentGate />;
  await requireGroupAccess(user, groupId, repo, "leader");
  if (!repo.care) return <CareUnavailable />;
  const data = await getLeaderGroupCare(user, groupId, repo).catch((e) => {
    if (e instanceof AccessError) notFound();
    throw e;
  });
  const t = await getTranslations("leaderHub");
  const tc = await getTranslations("care");
  const tCommon = await getTranslations("common");
  const locale = await getLocale();
  const shareUrl = data.link ? `${await siteOrigin()}/care/${data.link.token}` : null;
  const qr = shareUrl ? await QRCode.toDataURL(shareUrl, { margin: 1, width: 220 }) : null;
  const safety = data.analysis.signals.find((s) => s.code === "crisis" || s.code === "contact_request");
  const openSupport = data.supportRequests.filter(
    (p) => p.evidence.kind === "support_request" && p.evidence.status === "open",
  );

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link href="/leader" className="text-body text-muted-foreground hover:underline">
            ← {t("back")}
          </Link>
          <h1 className="text-heading font-bold">{data.group.name}</h1>
          <p className="text-body text-muted-foreground">{data.leaderName ?? t("leaderFallback")}</p>
        </div>
        {data.latestSeason && (
          <Link className="text-body underline" href={`/leader/seasons/${data.latestSeason.id}`}>
            {t("planStudies")}
          </Link>
        )}
      </div>

      {safety && (
        <div role="alert" className="rounded-lg border-2 border-destructive/50 bg-destructive/10 p-4" data-testid="safety-alert">
          <p className="text-body font-semibold">{t("safetyTitle")}</p>
          <p className="mt-1 text-body">{t("safetyBody")}</p>
          <p className="mt-2 text-body font-medium">{tc(`signals.${safety.code}`)}</p>
        </div>
      )}

      <div data-testid="leader-care-brief">
        <CareBriefCard analysis={data.analysis} title={t("briefTitle")} />
      </div>

      <Card data-testid="member-share-link">
        <CardHeader>
          <CardTitle>{t("shareTitle")}</CardTitle>
          <CardDescription>{t("shareHint")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4 md:flex-row">
          {shareUrl && qr ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qr} alt={t("qrAlt")} width={160} height={160} className="rounded-lg bg-white p-1" />
              <div className="flex flex-1 flex-col gap-2">
                <code className="max-w-full truncate rounded bg-muted px-2 py-1 text-body">{shareUrl}</code>
                <div>
                  <CopyButton value={shareUrl} label={tCommon("copy")} copiedLabel={tCommon("copied")} />
                </div>
              </div>
            </>
          ) : (
            <p className="text-body text-muted-foreground">{t("noLink")}</p>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{t("checkinTitle")}</CardTitle>
            <CardDescription>{t("checkinHint")}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <PulseForm mode="leader" submitAction={submitLeaderCheckinAction.bind(null, groupId)} />
            <div>
              <p className="mb-2 text-body font-medium">{t("ownCheckinsTitle")}</p>
              {data.ownCheckins.length === 0 ? (
                <p className="text-body text-muted-foreground">{t("checkinEmpty")}</p>
              ) : (
                <ul className="flex flex-col divide-y text-body">
                  {data.ownCheckins.map((p) => (
                    <li key={p.evidence.id} className="py-2 first:pt-0 last:pb-0">
                      <span className="mr-2 text-muted-foreground">{p.evidence.occurredAt.slice(0, 10)}</span>
                      {p.body ?? t("noNote")}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("supportTitle")}</CardTitle>
            <CardDescription>{t("supportHint")}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <form action={requestSupportFormAction.bind(null, groupId)} className="flex flex-col gap-2" data-testid="support-request-form">
              <Label htmlFor="support-message">{t("supportMessageLabel")}</Label>
              <Textarea id="support-message" name="message" maxLength={1000} placeholder={t("supportMessagePlaceholder")} />
              <div>
                <SubmitButton variant="secondary">{t("supportSubmit")}</SubmitButton>
              </div>
            </form>
            <div className="flex flex-col gap-2" data-testid="support-request-status">
              {openSupport.length === 0 ? (
                <p className="text-body text-muted-foreground">{t("supportEmpty")}</p>
              ) : (
                <ul className="flex flex-col divide-y text-body">
                  {openSupport.map((p) => (
                    <li key={p.evidence.id} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-compact font-medium">{t("supportOpen")}</span>
                        <span className="text-compact text-muted-foreground">{p.evidence.occurredAt.slice(0, 10)}</span>
                      </div>
                      {p.body && <p>{p.body}</p>}
                      <form action={resolveSupportRequestFormAction.bind(null, groupId, p.evidence.id)}>
                        <SubmitButton size="sm" variant="outline">
                          {t("supportResolve")}
                        </SubmitButton>
                      </form>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t("prayerTitle")}</CardTitle>
          <CardDescription>{t("prayerHint")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <PrayerForm mode="leader" submitAction={submitLeaderPrayerAction.bind(null, groupId)} />
          <div className="flex flex-col gap-3" data-testid="leader-prayer-list">
            {data.prayerBoard.length === 0 ? (
              <p className="text-body text-muted-foreground">{t("prayerEmpty")}</p>
            ) : (
              <ul className="flex flex-col divide-y text-body">
                {data.prayerBoard.map((p) => {
                  if (p.evidence.kind !== "prayer") return null;
                  return (
                    <li key={p.evidence.id} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="font-medium">{p.displayName ?? tc("prayer.anonymousAuthor")}</span>
                        <span className="text-compact text-muted-foreground">{tc(`prayer.visibilityBadge.${p.evidence.visibility}`)}</span>
                        {p.evidence.shareWithPastor && (
                          <span className="text-compact text-muted-foreground">{tc("prayer.sharedWithPastor")}</span>
                        )}
                        {p.evidence.status === "answered" && (
                          <span className="text-compact font-medium text-success">{tc("prayer.answered")}</span>
                        )}
                      </div>
                      <p>{p.body}</p>
                      <div className="flex flex-wrap items-center gap-2">
                        <PrayButton
                          count={p.evidence.prayedCount}
                          action={prayForGroupRequestAction.bind(null, groupId, p.evidence.id)}
                        />
                        <form
                          action={setPrayerStatusFormAction.bind(
                            null,
                            groupId,
                            p.evidence.id,
                            p.evidence.status === "open" ? "answered" : "open",
                          )}
                        >
                          <SubmitButton size="sm" variant="ghost">
                            {p.evidence.status === "open" ? tc("prayer.markAnswered") : tc("prayer.markOpen")}
                          </SubmitButton>
                        </form>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card data-testid="leader-group-pulse">
          <CardHeader>
            <CardTitle>{t("pulseTitle")}</CardTitle>
            <CardDescription>{t("pulseHint")}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <PulseTrend weeks={data.trend} />
            <p className="text-compact text-muted-foreground">{t("pulsePrivacy")}</p>
          </CardContent>
        </Card>

        <Card data-testid="shared-members">
          <CardHeader>
            <CardTitle>{t("membersTitle")}</CardTitle>
            <CardDescription>{t("membersHint")}</CardDescription>
          </CardHeader>
          <CardContent>
            {data.sharedMemberCheckins.length === 0 ? (
              <p className="text-body text-muted-foreground">{t("membersEmpty")}</p>
            ) : (
              <ul className="flex flex-col divide-y text-body">
                {data.sharedMemberCheckins.map((p) => (
                  <li key={p.evidence.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{p.displayName ?? t("anonymousName")}</span>
                      <span className="text-compact text-muted-foreground">{p.evidence.occurredAt.slice(0, 10)}</span>
                    </div>
                    {p.body && <p className="mt-1">{p.body}</p>}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Card data-testid="leader-care-timeline">
        <CardHeader>
          <CardTitle>{t("hubTitle")}</CardTitle>
          <CardDescription>{t("hubHint")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          {data.hubRecords.length === 0 ? (
            <p className="text-body text-muted-foreground">{t("timelineEmpty")}</p>
          ) : (
            <ul className="flex flex-col divide-y text-body">
              {data.hubRecords.map((p) => {
                const e = p.evidence;
                return (
                  <li key={e.id} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="text-compact text-muted-foreground">{tc(`kinds.${e.kind}`)}</span>
                      <span className="text-compact text-muted-foreground">{e.occurredAt.slice(0, 10)}</span>
                      {e.kind === "follow_up" && (
                        <span className="text-compact font-medium">{e.status === "done" ? t("done") : t("open")}</span>
                      )}
                    </div>
                    {e.kind === "care_note" && (
                      <>
                        <p className="font-medium">{e.title}</p>
                        <p>{p.body}</p>
                        {p.displayName && <p className="text-muted-foreground">{p.displayName}</p>}
                      </>
                    )}
                    {e.kind === "follow_up" && (
                      <>
                        <p className="font-medium">{e.title}</p>
                        <p className="text-muted-foreground">{e.dueAt.slice(0, 10)}</p>
                        <form action={setFollowUpStatusFormAction.bind(null, groupId, e.id, e.status === "open" ? "done" : "open")}>
                          <SubmitButton size="sm" variant="outline">
                            {e.status === "open" ? t("markDone") : t("reopen")}
                          </SubmitButton>
                        </form>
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
                        <span className="text-compact font-medium">
                          {e.status === "open" ? t("supportOpen") : t("supportResolved")}
                        </span>
                      </>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          <div className="grid gap-4 md:grid-cols-2">
            <form action={createFollowUpFormAction.bind(null, groupId)} className="flex flex-col gap-2 rounded-lg bg-muted/40 p-3">
              <p className="text-body font-medium">{t("addFollowUp")}</p>
              <Label htmlFor="fu-title">{t("followUpTitle")}</Label>
              <Input id="fu-title" name="title" required maxLength={120} />
              <Label htmlFor="fu-subject">{t("followUpSubject")}</Label>
              <Input id="fu-subject" name="subject" maxLength={60} />
              <Label htmlFor="fu-due">{t("followUpDue")}</Label>
              <Input id="fu-due" name="due_at" type="date" required />
              <label className="flex min-h-11 items-center gap-2 text-body">
                <Checkbox name="share_with_pastor" />
                {t("sharePastor")}
              </label>
              <div>
                <SubmitButton size="sm">{t("add")}</SubmitButton>
              </div>
            </form>

            <form action={createCareNoteFormAction.bind(null, groupId)} className="flex flex-col gap-2 rounded-lg bg-muted/40 p-3">
              <p className="text-body font-medium">{t("addCareNote")}</p>
              <Label htmlFor="note-title">{t("noteTitle")}</Label>
              <Input id="note-title" name="title" required maxLength={120} />
              <Label htmlFor="note-subject">{t("noteSubject")}</Label>
              <Input id="note-subject" name="subject" maxLength={60} />
              <Label htmlFor="note-body">{t("noteBody")}</Label>
              <Textarea id="note-body" name="body" required maxLength={2000} />
              <label className="flex min-h-11 items-center gap-2 text-body">
                <Checkbox name="share_with_pastor" />
                {t("sharePastor")}
              </label>
              <div>
                <SubmitButton size="sm" variant="secondary">
                  {t("add")}
                </SubmitButton>
              </div>
            </form>
          </div>
        </CardContent>
      </Card>

      <Card data-testid="leader-resources">
        <CardHeader>
          <CardTitle>{t("resourcesTitle")}</CardTitle>
          <CardDescription>{t("resourcesHint")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {data.resources.length === 0 ? (
            <p className="text-body text-muted-foreground">{t("resourcesEmpty")}</p>
          ) : (
            <ul className="flex flex-col gap-2 text-body">
              {data.resources.map((r) => (
                <li key={r.id}>
                  <a className="font-medium underline" href={r.url} target="_blank" rel="noreferrer">
                    {isZh(locale) ? r.title_zh || r.title : r.title}
                  </a>
                  <p className="text-muted-foreground">{r.description}</p>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
