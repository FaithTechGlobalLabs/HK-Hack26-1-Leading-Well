import Link from "next/link";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { HeartPulse, UserRound } from "lucide-react";
import { getLocale, getFormatter, getTranslations } from "next-intl/server";
import { ActionButton, ActionForm } from "@/components/care/action-form";
import { CareBriefCard } from "@/components/care/care-brief-card";
import { GroupJourney } from "@/components/care/group-journey";
import { PrayButton } from "@/components/care/pray-button";
import { PrayerAlerts } from "@/components/care/prayer-alert";
import { PrayerForm } from "@/components/care/prayer-form";
import { PulseForm } from "@/components/care/pulse-form";
import { PulseTrend } from "@/components/care/pulse-trend";
import { SeverityBadge } from "@/components/care/severity-badge";
import { CareUnavailable } from "@/components/care/unavailable";
import { FollowUpStatusControls } from "@/components/care/follow-up-status-controls";
import { OutreachConfirmButton } from "@/components/care/outreach-confirm-button";
import { CopyButton } from "@/components/copy-button";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { MobileCollapse } from "@/components/ui/mobile-collapse";
import { SectionNav } from "@/components/ui/section-nav";
import { Checkbox } from "@/components/ui/checkbox";
import { Input, Label, Textarea } from "@/components/ui/input";
import { PageMasthead } from "@/components/ui/page-masthead";
import { getLeaderGroupCare, getWhatsAppLinkPanelData } from "@/lib/care/service";
import { prayerSeverityOf, type FollowUpStatus, type FollowUpStatusChange } from "@/lib/care/types";
import { getRepo } from "@/lib/data";
import { siteOrigin } from "@/lib/page-auth";
import { requireGroupAccess, requireRole } from "@/lib/supabase/guards";
import { ConsentGate } from "@/components/pilot/consent-gate";
import { PILOT_CONSENT_VERSION } from "@/lib/pilot/consent";
import { AccessError } from "@/lib/services";
import { isZh } from "@/lib/taxonomy";
import {
  createCareNoteStateAction,
  createFollowUpStateAction,
  createPrayerReachOutStateAction,
  prayForGroupRequestAction,
  requestSupportStateAction,
  resolveSupportStateAction,
  setFollowUpStatusStateAction,
  setPrayerStatusStateAction,
  submitLeaderCheckinAction,
  submitLeaderPrayerAction,
  startWhatsAppLinkFormAction,
  revokeWhatsAppLinkFormAction,
} from "../actions";

function initials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  return words
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
}

function hkDateAfter48Hours(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Hong_Kong" }).format(
    new Date(Date.now() + 48 * 3600 * 1000),
  );
}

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
  const whatsappPanel = await getWhatsAppLinkPanelData(user, groupId, repo);
  const tWhatsapp = await getTranslations("whatsappLink");
  const t = await getTranslations("leaderHub");
  const tResources = await getTranslations("resourceLibrary");
  const tc = await getTranslations("care");
  const tCommon = await getTranslations("common");
  const locale = await getLocale();
  const format = await getFormatter();
  const defaultFollowUpDue = hkDateAfter48Hours();
  const fmtDate = (iso: string) => format.dateTime(new Date(iso), { day: "numeric", month: "short", year: "numeric" });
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
  const shareUrl = data.link ? `${await siteOrigin()}/care/${data.link.token}` : null;
  const qr = shareUrl ? await QRCode.toDataURL(shareUrl, { margin: 1, width: 220 }) : null;
  const safety = data.analysis.signals.find((s) => s.code === "crisis" || s.code === "contact_request");
  const openSupport = data.supportRequests.filter(
    (p) => p.evidence.kind === "support_request" && p.evidence.status === "open",
  );

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-4 py-6 sm:gap-6 sm:px-6 sm:py-8">
      <PageMasthead
        back={{ href: "/leader", label: t("back") }}
        icon={<HeartPulse className="size-5" />}
        title={data.group.name}
        lede={data.leaderName ?? t("leaderFallback")}
        actions={
          data.latestSeason ? (
            <Link className={buttonVariants({ size: "sm", variant: "outline" })} href={`/leader/seasons/${data.latestSeason.id}`}>
              {t("planStudies")}
            </Link>
          ) : undefined
        }
      />

      <SectionNav
        items={[
          { href: "#brief", label: t("briefTitle") },
          { href: "#journey", label: tc("journey.title") },
          { href: "#prayer", label: t("prayerTitle") },
          { href: "#records", label: t("hubTitle") },
          { href: "#tools", label: t("moreTools") },
          { href: "#resources", label: t("resourcesTitle") },
        ]}
      />

      {safety && (
        <div role="alert" className="rounded-[10px] bg-crisis-wash p-4 ring-1 ring-crisis/25" data-testid="safety-alert">
          <p className="text-body font-semibold text-ink">{t("safetyTitle")}</p>
          <p className="mt-1 text-body text-ink">{t("safetyBody")}</p>
          <p className="mt-2 text-body font-medium text-crisis">{tc(`signals.${safety.code}`)}</p>
        </div>
      )}

      <PrayerAlerts
        alerts={data.prayerAlerts}
        reachOutAction={createPrayerReachOutStateAction.bind(null, groupId)}
      />

      <div id="brief" data-testid="leader-care-brief" className="scroll-mt-28">
        <CareBriefCard analysis={data.analysis} title={t("briefTitle")} />
      </div>

      <div id="journey" className="scroll-mt-28">
        <GroupJourney journey={data.journey} />
      </div>

      <Card data-testid="whatsapp-link-panel" className="scroll-mt-28">
        <CardHeader>
          <CardTitle>{tWhatsapp("title")}</CardTitle>
          <CardDescription>{tWhatsapp("hint")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <p data-testid="whatsapp-link-status" className="rounded-[10px] bg-paper-deep px-3 py-2 text-body text-ink">
            {whatsappPanel.configured ? tWhatsapp("configured") : tWhatsapp("notConfigured")}
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-compact font-medium text-ink-soft">{tWhatsapp("groupCodeLabel")}</span>
            <code data-testid="whatsapp-group-code" className="rounded-[8px] bg-paper-deep px-3 py-1.5 font-mono text-title font-semibold tracking-wider text-ink">
              {whatsappPanel.groupCode}
            </code>
            <CopyButton
              value={whatsappPanel.groupCode}
              label={tCommon("copy")}
              copiedLabel={tCommon("copied")}
              failedLabel={tCommon("copyFailed")}
              textareaLabel={tCommon("copyText")}
            />
          </div>
          <p className="text-body text-ink-soft">{tWhatsapp("commandHint", { code: whatsappPanel.groupCode })}</p>

          {whatsappPanel.activePhone && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] bg-paper-deep/50 p-3 ring-1 ring-rule/70">
              <p className="text-body font-medium text-ink" data-testid="whatsapp-bound-phone">
                {tWhatsapp("boundLabel", { phone: whatsappPanel.activePhone })}
              </p>
              <form action={revokeWhatsAppLinkFormAction.bind(null, groupId)}>
                <button type="submit" className={buttonVariants({ variant: "outline", size: "sm" })} data-testid="whatsapp-revoke">
                  {tWhatsapp("revoke")}
                </button>
              </form>
            </div>
          )}

          {whatsappPanel.pending && (
            <div data-testid="whatsapp-pending-code" className="flex flex-col gap-2 rounded-[12px] bg-accent/40 p-3 ring-1 ring-rule">
              <p className="text-compact font-medium text-ink-soft">{tWhatsapp("pendingLabel")}</p>
              <code className="break-all font-mono text-heading font-semibold text-ink">{whatsappPanel.pending.code}</code>
              <p className="text-compact tabular-nums text-ink-soft">
                {tWhatsapp("expiresAt", {
                  time: format.dateTime(new Date(whatsappPanel.pending.expiresAt), { hour: "2-digit", minute: "2-digit" }),
                })}
              </p>
              <p className="text-body text-ink">{tWhatsapp("sendLinkInstruction", { code: whatsappPanel.pending.code })}</p>
              {whatsappPanel.botPhoneDigits && (
                <div>
                  <a
                    href={`https://wa.me/${whatsappPanel.botPhoneDigits}?text=${encodeURIComponent(`LINK ${whatsappPanel.pending.code}`)}`}
                    target="_blank"
                    rel="noreferrer"
                    className={buttonVariants({ variant: "outline", size: "sm" })}
                    data-testid="whatsapp-link-wa-href"
                  >
                    {tWhatsapp("openWhatsAppLink")}
                  </a>
                </div>
              )}
            </div>
          )}

          <div>
            <form action={startWhatsAppLinkFormAction.bind(null, groupId)}>
              <button type="submit" className={buttonVariants({ variant: "secondary" })} data-testid="whatsapp-link-start">
                {whatsappPanel.pending ? tWhatsapp("regenerateLink") : tWhatsapp("startLink")}
              </button>
            </form>
          </div>

          {whatsappPanel.botPhoneDigits ? (
            <div className="flex flex-wrap gap-3">
              <a
                href={`https://wa.me/${whatsappPanel.botPhoneDigits}?text=${encodeURIComponent(`NOTE ${whatsappPanel.groupCode} `)}`}
                target="_blank"
                rel="noreferrer"
                className={buttonVariants({ variant: "outline", size: "sm" })}
                data-testid="whatsapp-note-template-link"
              >
                {tWhatsapp("noteTemplateLabel")}
              </a>
              <a
                href={`https://wa.me/${whatsappPanel.botPhoneDigits}?text=${encodeURIComponent(`FLAG ${whatsappPanel.groupCode} `)}`}
                target="_blank"
                rel="noreferrer"
                className={buttonVariants({ variant: "outline", size: "sm" })}
                data-testid="whatsapp-flag-template-link"
              >
                {tWhatsapp("flagTemplateLabel")}
              </a>
            </div>
          ) : (
            <p className="text-compact text-ink-soft">{tWhatsapp("waUnavailable")}</p>
          )}
        </CardContent>
      </Card>

      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-12 lg:items-start">
        <MobileCollapse title={t("moreTools")} className="order-2 scroll-mt-28 lg:order-none lg:col-span-5 lg:col-start-8 lg:row-start-1">
        <div className="flex flex-col gap-5">
          <Card data-testid="member-share-link" className="bg-gradient-to-br from-accent/60 via-card to-card">
            <CardHeader>
              <CardTitle>{t("shareTitle")}</CardTitle>
              <CardDescription>{t("shareHint")}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center">
              {shareUrl && qr ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={qr} alt={t("qrAlt")} width={112} height={112} className="size-28 shrink-0 rounded-[10px] bg-card p-2 ring-1 ring-rule dark:invert" />
                  <div className="flex min-w-0 flex-1 flex-col gap-2">
                    <code className="max-w-full rounded-[8px] bg-paper-deep px-2.5 py-1.5 text-compact leading-snug text-ink [overflow-wrap:anywhere]">{shareUrl}</code>
                    <div>
                      <CopyButton
                        value={shareUrl}
                        label={tCommon("copy")}
                        copiedLabel={tCommon("copied")}
                        failedLabel={tCommon("copyFailed")}
                        textareaLabel={tCommon("copyText")}
                      />
                    </div>
                  </div>
                </>
              ) : (
                <p className="text-body text-ink-soft">{t("noLink")}</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t("checkinTitle")}</CardTitle>
              <CardDescription>{t("checkinHint")}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <PulseForm mode="leader" submitAction={submitLeaderCheckinAction.bind(null, groupId)} />
              <div>
                <p className="mb-2 text-body font-medium text-ink">{t("ownCheckinsTitle")}</p>
                {data.ownCheckins.length === 0 ? (
                  <p className="text-body text-ink-soft">{t("checkinEmpty")}</p>
                ) : (
                  <ul className="flex flex-col divide-y divide-rule text-body">
                    {data.ownCheckins.map((p) => (
                      <li key={p.evidence.id} className="py-2 first:pt-0 last:pb-0">
                        <span className="mr-2 tabular-nums text-ink-soft">{fmtDate(p.evidence.occurredAt)}</span>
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
              <ActionForm action={requestSupportStateAction.bind(null, groupId)} submitLabel={t("supportSubmit")} variant="secondary" testId="support-request-form">
                <Label htmlFor="support-message">{t("supportMessageLabel")}</Label>
                <Textarea id="support-message" name="message" maxLength={1000} placeholder={t("supportMessagePlaceholder")} />
              </ActionForm>
              <div className="flex flex-col gap-2" data-testid="support-request-status">
                {openSupport.length === 0 ? (
                  <p className="text-body text-ink-soft">{t("supportEmpty")}</p>
                ) : (
                  <ul className="flex flex-col divide-y divide-rule text-body">
                    {openSupport.map((p) => (
                      <li key={p.evidence.id} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-compact font-medium text-ink">{t("supportOpen")}</span>
                          <span className="text-compact tabular-nums text-ink-soft">{fmtDate(p.evidence.occurredAt)}</span>
                        </div>
                        {p.body && <p>{p.body}</p>}
                        <ActionButton action={resolveSupportStateAction.bind(null, groupId, p.evidence.id)} label={t("supportResolve")} variant="outline" size="sm" />
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </CardContent>
          </Card>

          <Card data-testid="leader-group-pulse">
            <CardHeader>
              <CardTitle>{t("pulseTitle")}</CardTitle>
              <CardDescription>{t("pulseHint")}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <PulseTrend weeks={data.trend} />
              <p className="text-compact text-ink-soft">{t("pulsePrivacy")}</p>
            </CardContent>
          </Card>

          <Card data-testid="shared-members">
            <CardHeader>
              <CardTitle>{t("membersTitle")}</CardTitle>
              <CardDescription>{t("membersHint")}</CardDescription>
            </CardHeader>
            <CardContent>
              {data.sharedMemberCheckins.length === 0 ? (
                <p className="text-body text-ink-soft">{t("membersEmpty")}</p>
              ) : (
                <ul className="flex flex-col divide-y divide-rule text-body">
                  {data.sharedMemberCheckins.map((p) => (
                    <li
                      key={p.evidence.id}
                      className="py-3 first:pt-0 last:pb-0"
                      data-testid={`member-checkin-row-${p.evidence.id}`}
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-ink">{p.displayName ?? t("anonymousName")}</span>
                        <span className="tabular-nums text-compact text-ink-soft">{fmtDate(p.evidence.occurredAt)}</span>
                      </div>
                      {p.body && <p className="mt-1">{p.body}</p>}
                      {p.redacted === false &&
                        p.evidence.kind === "checkin" &&
                        p.evidence.author.role === "member" && (
                          <OutreachConfirmButton
                            evidenceId={p.evidence.id}
                            outreachConfirmedAt={p.evidence.outreachConfirmedAt ?? null}
                            crisis={p.evidence.crisis}
                            className="mt-2"
                          />
                        )}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card id="resources" data-testid="leader-resources" className="scroll-mt-28">
            <CardHeader>
              <CardTitle>{t("resourcesTitle")}</CardTitle>
              <CardDescription>{t("resourcesHint")}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {data.resources.length === 0 ? (
                <p className="text-body text-ink-soft">{t("resourcesEmpty")}</p>
              ) : (
                <ul className="flex flex-col divide-y divide-rule text-body">
                  {data.resources.map((r) => (
                    <li key={r.id} className="py-3 first:pt-0 last:pb-0">
                      <a
                        className="inline-flex min-h-10 items-center font-medium text-primary underline decoration-transparent underline-offset-4 transition-colors hover:decoration-primary"
                        href={r.url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {isZh(locale) ? r.title_zh || r.title : r.title}
                      </a>
                      <p className="text-ink-soft">{r.description}</p>
                    </li>
                  ))}
                </ul>
              )}
              <div className="border-t border-rule pt-3">
                <Link
                  href="/leader/resources"
                  className={buttonVariants({ variant: "outline" })}
                  data-testid={`leader-resources-entry-${groupId}`}
                >
                  {tResources("groupEntryLabel")}
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>
        </MobileCollapse>

        <div className="order-1 flex flex-col gap-5 lg:order-none lg:col-span-7 lg:col-start-1 lg:row-start-1">
          <Card id="prayer" className="scroll-mt-28">
            <CardHeader>
              <CardTitle>{t("prayerTitle")}</CardTitle>
              <CardDescription>{t("prayerHint")}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <PrayerForm mode="leader" submitAction={submitLeaderPrayerAction.bind(null, groupId)} />
              <div className="flex flex-col gap-3" data-testid="leader-prayer-list">
                {data.prayerBoard.length === 0 ? (
                  <p className="text-body text-ink-soft">{t("prayerEmpty")}</p>
                ) : (
                  <ul className="flex flex-col divide-y divide-rule text-body">
                    {data.prayerBoard.map((p) => {
                      if (p.evidence.kind !== "prayer") return null;
                      const severity = prayerSeverityOf(p.evidence);
                      return (
                        <li key={p.evidence.id} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                            <span className="flex items-center gap-2">
                              <span
                                aria-hidden
                                className={`grid size-7 shrink-0 place-items-center rounded-[9px] text-compact font-semibold ${
                                  p.displayName
                                    ? "bg-[linear-gradient(135deg,var(--primary)_0%,oklch(0.62_0.24_330)_100%)] text-white"
                                    : "bg-paper-deep text-ink-soft"
                                }`}
                              >
                                {p.displayName ? initials(p.displayName) : <UserRound className="size-3.5" />}
                              </span>
                              <span className="font-medium text-ink">{p.displayName ?? tc("prayer.anonymousAuthor")}</span>
                            </span>
                            {severity !== "none" && <SeverityBadge severity={severity} />}
                            <span className="text-compact text-ink-soft">{tc(`prayer.visibilityBadge.${p.evidence.visibility}`)}</span>
                            {p.evidence.shareWithPastor && (
                              <span className="text-compact text-ink-soft">{tc("prayer.sharedWithPastor")}</span>
                            )}
                            {p.evidence.status === "answered" && (
                              <span className="text-compact font-medium text-success">{tc("prayer.answered")}</span>
                            )}
                          </div>
                          <p className="text-prose leading-relaxed text-ink">{p.body}</p>
                          <div className="flex flex-wrap items-start gap-2">
                            {severity !== "crisis" && (
                              <PrayButton
                                count={p.evidence.prayedCount}
                                action={prayForGroupRequestAction.bind(null, groupId, p.evidence.id)}
                              />
                            )}
                            <ActionButton
                              action={setPrayerStatusStateAction.bind(null, groupId, p.evidence.id, p.evidence.status === "open" ? "answered" : "open")}
                              label={p.evidence.status === "open" ? tc("prayer.markAnswered") : tc("prayer.markOpen")}
                              variant="ghost"
                              size="sm"
                            ></ActionButton>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </CardContent>
          </Card>

          <Card id="records" data-testid="leader-care-timeline" className="scroll-mt-28">
            <CardHeader>
              <CardTitle>{t("hubTitle")}</CardTitle>
              <CardDescription>{t("hubHint")}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-5">
              {data.hubRecords.length === 0 ? (
                <p className="text-body text-ink-soft">{t("timelineEmpty")}</p>
              ) : (
                <ul className="defer-render max-h-[36rem] flex flex-col divide-y divide-rule overflow-y-auto pr-1 text-body">
                  {data.hubRecords.map((p) => {
                    const e = p.evidence;
                    return (
                      <li
                        key={e.id}
                        className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0"
                        data-testid={e.kind === "follow_up" ? `follow-up-row-${e.id}` : undefined}
                      >
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                          <span className="rounded-[6px] bg-paper-deep px-1.5 py-0.5 text-compact leading-tight font-medium text-ink-soft">
                            {tc(`kinds.${e.kind}`)}
                          </span>
                          <span className="text-compact tabular-nums text-ink-soft">{fmtDate(e.occurredAt)}</span>
                          {e.kind === "follow_up" && (
                            <span
                              id={`follow-up-status-${e.id}`}
                              tabIndex={-1}
                              className="rounded-sm text-compact font-medium text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                              data-testid={`follow-up-status-${e.id}`}
                            >
                              {statusLabel(e.status)}
                            </span>
                          )}
                        </div>
                        {e.kind === "care_note" && (
                          <>
                            <p className="font-medium text-ink">{e.title}</p>
                            {p.body && <p className="text-ink">{p.body}</p>}
                            {p.displayName && <p className="text-ink-soft">{p.displayName}</p>}
                          </>
                        )}
                        {e.kind === "follow_up" && (
                          <>
                            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                              <div className="min-w-0">
                                <p className="font-medium text-ink">{e.title}</p>
                                <p className="text-compact tabular-nums text-ink-soft">{fmtDate(e.dueAt)}</p>
                              </div>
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
                                  contacted: setFollowUpStatusStateAction.bind(null, groupId, e.id, "contacted"),
                                  done: setFollowUpStatusStateAction.bind(null, groupId, e.id, "done"),
                                  open: setFollowUpStatusStateAction.bind(null, groupId, e.id, "open"),
                                }}
                              />
                            </div>
                            {p.redacted === false && (
                              <OutreachConfirmButton
                                evidenceId={e.id}
                                outreachConfirmedAt={e.outreachConfirmedAt ?? null}
                              />
                            )}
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
                            <span className="text-compact font-medium text-ink-soft">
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
                <ActionForm
                  action={createFollowUpStateAction.bind(null, groupId)}
                  className="rounded-[10px] bg-paper-deep/50 p-3"
                  testId="leader-follow-up-form"
                  submitLabel={t("add")}
                  variant="secondary"
                  size="sm"
                >
                  <p className="text-body font-medium text-ink">{t("addFollowUp")}</p>
                  <Label htmlFor="fu-title">{t("followUpTitle")}</Label>
                  <Input id="fu-title" name="title" maxLength={120} />
                  <Label htmlFor="fu-subject">{t("followUpSubject")}</Label>
                  <Input id="fu-subject" name="subject" maxLength={60} />
                  <Label htmlFor="fu-due">{t("followUpDue")}</Label>
                  <Input id="fu-due" name="due_at" type="date" defaultValue={defaultFollowUpDue} />
                  <label className="flex min-h-11 items-center gap-2 text-body">
                    <Checkbox name="share_with_pastor" />
                    {t("sharePastor")}
                  </label>
                </ActionForm>

                <ActionForm
                  action={createCareNoteStateAction.bind(null, groupId)}
                  className="rounded-[10px] bg-paper-deep/50 p-3"
                  testId="leader-care-note-form"
                  submitLabel={t("add")}
                  variant="secondary"
                  size="sm"
                >
                  <p className="text-body font-medium text-ink">{t("addCareNote")}</p>
                  <Label htmlFor="note-title">{t("noteTitle")}</Label>
                  <Input id="note-title" name="title" maxLength={120} />
                  <Label htmlFor="note-subject">{t("noteSubject")}</Label>
                  <Input id="note-subject" name="subject" maxLength={60} />
                  <Label htmlFor="note-body">{t("noteBody")}</Label>
                  <Textarea id="note-body" name="body" maxLength={2000} />
                  <label className="flex min-h-11 items-center gap-2 text-body">
                    <Checkbox name="share_with_pastor" />
                    {t("sharePastor")}
                  </label>
                </ActionForm>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
