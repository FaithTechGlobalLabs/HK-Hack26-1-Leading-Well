import Link from "next/link";
import { Fragment } from "react";
import { Tag } from "@openuidev/react-ui";
import {
  BookOpen,
  CalendarCheck,
  CalendarDays,
  ClipboardCheck,
  Database,
  FileSpreadsheet,
  FileText,
  Heart,
  HeartPulse,
  Landmark,
  ListChecks,
  MessageCircle,
  MessageSquareText,
  Table2,
} from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { CareUnavailable } from "@/components/care/unavailable";
import { FollowUpStatusControls } from "@/components/care/follow-up-status-controls";
import { ActionForm } from "@/components/care/action-form";
import { ConnectorPanel } from "@/components/hub/connector-panel";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { SectionNav } from "@/components/ui/section-nav";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { PageMasthead } from "@/components/ui/page-masthead";
import { StatStrip } from "@/components/ui/stat-strip";
import { IMPORT_CONNECTORS, PLANNED_CONNECTORS } from "@/lib/care/connectors";
import { getHubPageData } from "@/lib/care/service";
import type { FollowUpStatus, FollowUpStatusChange } from "@/lib/care/types";
import { getRepo } from "@/lib/data";
import { requireRole } from "@/lib/supabase/guards";
import { ConsentGate } from "@/components/pilot/consent-gate";
import { PILOT_CONSENT_VERSION } from "@/lib/pilot/consent";
import { createHubManualStateAction, setHubFollowUpStatusStateAction } from "../care/actions";

const CONNECTOR_ICONS = {
  care_notes: FileText,
  events: CalendarDays,
  attendance: ClipboardCheck,
  follow_ups: ListChecks,
} as const;

const PLANNED_ICONS = {
  google_sheets: FileSpreadsheet,
  church_management: Landmark,
} as const;

const KIND_ICONS = {
  care_note: FileText,
  follow_up: CalendarCheck,
  event: CalendarDays,
  attendance: ClipboardCheck,
  prayer: Heart,
  checkin: HeartPulse,
  support_request: MessageSquareText,
} as const;

const KIND_TONES: Record<string, string> = {
  care_note: "bg-paper-deep text-ink-soft",
  follow_up: "bg-accent text-primary",
  event: "bg-steady-wash text-success",
  attendance: "bg-paper-deep text-ink-soft",
  prayer: "bg-[oklch(0.56_0.19_300/0.14)] text-[oklch(0.48_0.19_300)]",
  checkin: "bg-accent text-primary",
  support_request: "bg-watch-wash text-warning",
};

function weekKeyOf(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  const day = (d.getUTCDay() + 6) % 7;
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day)).toISOString().slice(0, 10);
}

const TILE_TONES = [
  "bg-[oklch(0.606_0.25_292)] text-white shadow-[0_4px_10px_oklch(0.606_0.25_292/0.25)]",
  "bg-[oklch(0.55_0.15_150)] text-white shadow-[0_4px_10px_oklch(0.55_0.15_150/0.22)]",
  "bg-[oklch(0.64_0.15_65)] text-white shadow-[0_4px_10px_oklch(0.64_0.15_65/0.22)]",
  "bg-[oklch(0.56_0.19_300)] text-white shadow-[0_4px_10px_oklch(0.56_0.19_300/0.22)]",
];

export default async function HubPage() {
  const repo = getRepo();
  const user = await requireRole("pastor", repo);
  const staffConsent = repo.getStaffConsent ? await repo.getStaffConsent(user, PILOT_CONSENT_VERSION) : true;
  if (!staffConsent) return <ConsentGate />;
  if (!repo.care) return <CareUnavailable />;
  const data = await getHubPageData(user, repo);
  const t = await getTranslations("hub");
  const tc = await getTranslations("care");
  const format = await getFormatter();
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
  const groupNames = new Map(data.groups.map((g) => [g.id, g.name]));

  const timelineRows = data.timeline.map((p, i) => {
    const weekStart = weekKeyOf(p.evidence.occurredAt);
    const prev = i > 0 ? weekKeyOf(data.timeline[i - 1].evidence.occurredAt) : null;
    return { p, weekStart, showWeek: weekStart !== prev };
  });

  const tiles: { label: string; value: number }[] = [
    { label: t("stats.linkedRecords"), value: data.stats.linkedRecords },
    { label: t("stats.connectorRuns"), value: data.stats.connectorRuns },
    { label: t("stats.openFollowUps"), value: data.stats.openFollowUps },
    { label: t("stats.teachingResources"), value: data.stats.teachingResources },
  ];

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-4 py-6 sm:gap-6 sm:px-6 sm:py-8" data-testid="hub-page">
      <PageMasthead
        back={{ href: "/pastor/care", label: t("back") }}
        title={t("title")}
        lede={t("subtitle")}
        icon={<Database className="size-5" />}
        actions={
          <Link className={buttonVariants({ size: "sm", variant: "outline" })} href="/pastor">
            {t("catalogLink")}
          </Link>
        }
      />

      <StatStrip items={tiles} />

      <SectionNav
        items={[
          { href: "#sources", label: t("connectorsTitle") },
          { href: "#manual", label: t("manualTitle") },
          { href: "#timeline", label: t("timelineTitle") },
          { href: "#runs", label: t("runsTitle") },
        ]}
      />

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_340px] xl:items-start">
        <section id="sources" className="flex min-w-0 scroll-mt-28 flex-col gap-3.5">
          <div>
            <h2 className="font-display text-heading font-semibold tracking-[-0.01em] text-ink">{t("connectorsTitle")}</h2>
            <p className="mt-1 text-body text-ink-soft">{t("connectorsHint")}</p>
          </div>
          <div className="flex flex-col gap-3">
            {IMPORT_CONNECTORS.map((c, idx) => {
              const lastRun = data.connectorRuns.find((r) => r.connectorId === c.id);
              const required = c.columns
                .filter((col) => col.required)
                .map((col) => col.name)
                .join(", ");
              const Icon = CONNECTOR_ICONS[c.id as keyof typeof CONNECTOR_ICONS] ?? Table2;
              return (
                <ConnectorPanel
                  key={c.id}
                  testId={`connector-${c.id}`}
                  connectorId={c.id}
                  title={t(`connectors.${c.id}.label`)}
                  hint={t(`connectors.${c.id}.hint`)}
                  icon={<Icon className="size-4" />}
                  tone={TILE_TONES[idx % TILE_TONES.length]}
                  meta={lastRun ? t("lastRun", { date: fmtDate(lastRun.importedAt) }) : t("neverRun")}
                  templateHref={`/api/care/template/${c.id}`}
                  templateLabel={t("template")}
                  fieldsLabel={t("requiredColumns")}
                  required={required}
                  defaultOpen={idx === 0}
                />
              );
            })}
            <Card data-testid="connector-whatsapp">
              <CardHeader className="p-4 pb-2.5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-2.5">
                    <span
                      aria-hidden
                      className="grid size-10 shrink-0 place-items-center rounded-[10px] bg-accent text-primary"
                    >
                      <MessageCircle className="size-4" />
                    </span>
                    <div className="min-w-0">
                      <CardTitle>{t("connectors.whatsapp.label")}</CardTitle>
                      <CardDescription>{t("connectors.whatsapp.hint")}</CardDescription>
                    </div>
                  </div>
                  <Badge variant={data.whatsappConfigured ? "success" : "secondary"}>{t("whatsappInboundBadge")}</Badge>
                </div>
              </CardHeader>
              <CardContent className="p-4 pt-0">
                <div data-testid="whatsapp-hub-card" className="flex flex-col gap-2">
                  <p data-testid="whatsapp-hub-status" className="text-body font-semibold text-ink">
                    {data.whatsappConfigured ? t("whatsappStatusConfigured") : t("whatsappStatusNotConfigured")}
                  </p>
                  <p className="text-body text-ink-soft">{t("whatsappSetup")}</p>
                  <p className="text-compact text-ink-soft">{t("whatsappTemplate")}</p>
                </div>
              </CardContent>
            </Card>
          </div>
        </section>

        <aside className="flex min-w-0 flex-col gap-5">
          <Card data-testid="connector-teaching_resources">
            <CardHeader className="p-4 pb-2.5">
              <div className="flex items-start gap-2.5">
                <span
                  aria-hidden
                  className="grid size-10 shrink-0 place-items-center rounded-[10px] bg-[oklch(0.55_0.15_150)] text-white shadow-[0_4px_10px_oklch(0.55_0.15_150/0.22)]"
                >
                  <BookOpen className="size-4" />
                </span>
                <div className="min-w-0">
                  <CardTitle>{t("connectors.teaching_resources.label")}</CardTitle>
                  <CardDescription>{t("connectors.teaching_resources.hint")}</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4 pt-0 text-body">
              <p className="tabular-nums text-ink-soft">{t("teachingCount", { n: data.stats.teachingResources })}</p>
              <Link className={buttonVariants({ size: "sm", variant: "outline" })} href="/pastor">
                {t("teachingOpen")}
              </Link>
            </CardContent>
          </Card>

          <Card id="manual" className="scroll-mt-28">
            <CardHeader className="p-4 pb-2.5">
              <CardTitle>{t("manualTitle")}</CardTitle>
              <CardDescription>{t("manualHint")}</CardDescription>
            </CardHeader>
            <CardContent className="p-4 pt-0">
              <ActionForm
                action={createHubManualStateAction}
                className="flex flex-col gap-3"
                testId="hub-manual-form"
                submitLabel={t("manualSubmit")}
              >
                <div className="flex flex-col gap-1">
                  <Label htmlFor="manual-group">{t("manualGroup")}</Label>
                  <Select id="manual-group" name="groupId" defaultValue="">
                    <option value="">{t("manualChurchWide")}</option>
                    {data.groups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="flex flex-col gap-1">
                    <Label htmlFor="manual-kind">{t("manualKind")}</Label>
                    <Select id="manual-kind" name="kind" defaultValue="care_note">
                      <option value="care_note">{tc("kinds.care_note")}</option>
                      <option value="follow_up">{tc("kinds.follow_up")}</option>
                      <option value="event">{tc("kinds.event")}</option>
                    </Select>
                  </div>
                  <div className="flex flex-col gap-1">
                    <Label htmlFor="manual-due">{t("manualDue")}</Label>
                    <Input id="manual-due" name="due_at" type="date" />
                  </div>
                </div>
                <div className="flex flex-col gap-1">
                  <Label htmlFor="manual-title">{t("manualTitleLabel")}</Label>
                  <Input id="manual-title" name="title" maxLength={120} />
                </div>
                <div className="flex flex-col gap-1">
                  <Label htmlFor="manual-subject">{t("manualSubject")}</Label>
                  <Input id="manual-subject" name="subject" maxLength={60} />
                </div>
                <div className="flex flex-col gap-1">
                  <Label htmlFor="manual-body">{t("manualBody")}</Label>
                  <Textarea id="manual-body" name="body" maxLength={2000} />
                </div>
              </ActionForm>
            </CardContent>
          </Card>

          <Card className="bg-paper-deep/50">
            <CardContent className="p-4">
              <ul className="flex flex-col divide-y divide-rule">
                {PLANNED_CONNECTORS.map((c) => {
                  const Icon = PLANNED_ICONS[c.id as keyof typeof PLANNED_ICONS] ?? Table2;
                  return (
                    <li
                      key={c.id}
                      data-testid={`connector-${c.id}`}
                      className="flex flex-col gap-1.5 py-3 first:pt-0 last:pb-0"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <span className="flex min-w-0 items-center gap-2 text-body font-semibold text-ink-soft">
                          <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-[8px] bg-card text-ink-soft ring-1 ring-rule">
                            <Icon className="size-3.5" />
                          </span>
                          <span className="truncate">{t(`connectors.${c.id}.label`)}</span>
                        </span>
                        <Tag variant="neutral" size="sm" text={t("plannedBadge")} />
                      </div>
                      <p className="text-compact text-ink-soft">{t(`connectors.${c.id}.hint`)}</p>
                    </li>
                  );
                })}
              </ul>
            </CardContent>
          </Card>
        </aside>
      </div>

      <Card id="timeline" className="scroll-mt-28">
        <CardHeader>
          <CardTitle>{t("timelineTitle")}</CardTitle>
          <CardDescription>{t("timelineHint")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3" data-testid="hub-timeline">
          {data.timeline.length === 0 ? (
            <p className="text-body text-ink-soft">{t("timelineEmpty")}</p>
          ) : (
            <ul className="defer-render max-h-[36rem] flex flex-col divide-y divide-rule overflow-y-auto pr-1 text-body">
              {timelineRows.map(({ p, weekStart, showWeek }) => {
                const e = p.evidence;
                const groupName = e.groupId ? groupNames.get(e.groupId) ?? e.groupId : t("churchWide");
                const weekHeader = showWeek ? (
                  <li className="list-none">
                    <p className="sticky top-0 z-10 -mx-1 flex items-center gap-2 bg-card/95 px-1 py-2 text-compact font-semibold tracking-wide text-ink-soft uppercase backdrop-blur lg:top-14">
                      <CalendarDays className="size-3.5" aria-hidden />
                      {t("weekOf", { date: format.dateTime(new Date(weekStart), { month: "short", day: "numeric" }) })}
                    </p>
                  </li>
                ) : null;
                if (p.redacted) {
                  return (
                    <Fragment key={e.id}>
                      {weekHeader}
                      <li className="my-2 rounded-[10px] bg-crisis-wash px-3 py-2.5 ring-1 ring-crisis/25">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="destructive">{t("safetyFlag")}</Badge>
                          <span className="text-compact tabular-nums text-ink-soft">{fmtDate(e.occurredAt)}</span>
                          <span className="text-compact text-ink-soft">{groupName}</span>
                        </div>
                      </li>
                    </Fragment>
                  );
                }
                return (
                  <Fragment key={e.id}>
                  {weekHeader}
                  <li
                    className="grid gap-2 py-4 first:pt-0 last:pb-0 sm:grid-cols-[6rem_1fr]"
                    data-testid={e.kind === "follow_up" ? `follow-up-row-${e.id}` : undefined}
                  >
                    <span className="text-compact tabular-nums text-ink-soft">{fmtDate(e.occurredAt)}</span>
                    <div className="flex min-w-0 items-start gap-2.5">
                      <span
                        aria-hidden
                        className={`mt-0.5 grid size-7 shrink-0 place-items-center rounded-[8px] ${KIND_TONES[e.kind] ?? "bg-paper-deep text-ink-soft"}`}
                      >
                        {(() => {
                          const KindIcon = KIND_ICONS[e.kind as keyof typeof KIND_ICONS] ?? Table2;
                          return <KindIcon className="size-3.5" />;
                        })()}
                      </span>
                      <div className="flex min-w-0 flex-1 flex-col gap-2">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="rounded-[6px] bg-paper-deep px-1.5 py-0.5 text-compact leading-tight font-medium text-ink-soft">
                          {tc(`kinds.${e.kind}`)}
                        </span>
                        <span className="text-compact text-ink-soft">{groupName}</span>
                        {e.source.kind !== "native" && <span className="text-compact text-ink-soft">{t("sourceImport")}</span>}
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
                      {p.displayName && <p className="font-medium text-ink">{p.displayName}</p>}
                      {e.kind === "care_note" && (
                        <>
                          <p className="font-medium text-ink">{e.title}</p>
                          <p className="text-ink">{p.body}</p>
                        </>
                      )}
                      {e.kind === "follow_up" && (
                        <>
                          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                            <div className="min-w-0">
                              <p className="font-medium text-ink">{e.title}</p>
                              <span className="text-compact tabular-nums text-ink-soft">{fmtDate(e.dueAt)}</span>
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
                                contacted: setHubFollowUpStatusStateAction.bind(null, e.id, "contacted"),
                                done: setHubFollowUpStatusStateAction.bind(null, e.id, "done"),
                                open: setHubFollowUpStatusStateAction.bind(null, e.id, "open"),
                              }}
                            />
                          </div>
                          {e.statusHistory.length > 0 && (
                            <div
                              data-testid={`follow-up-trail-${e.id}`}
                              className="mt-1 rounded-[10px] bg-paper-deep/60 px-4 py-2 ring-1 ring-rule/70"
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
                          <span className="text-ink-soft">{e.location}</span>
                        </>
                      )}
                      {e.kind === "attendance" && (
                        <>
                          <p className="font-medium text-ink">{e.eventName}</p>
                          <span className="tabular-nums text-ink-soft">
                            {e.attended}
                            {e.invited != null ? ` / ${e.invited}` : ""}
                          </span>
                        </>
                      )}
                      {e.kind === "support_request" && p.body && <p className="text-ink">{p.body}</p>}
                      {e.kind === "checkin" && p.body && <p className="text-ink">{p.body}</p>}
                      {e.kind === "prayer" && <p className="text-ink">{p.body}</p>}
                      </div>
                    </div>
                  </li>
                  </Fragment>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card id="runs" className="scroll-mt-28">
        <CardHeader>
          <CardTitle>{t("runsTitle")}</CardTitle>
        </CardHeader>
        <CardContent
          className="overflow-x-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          tabIndex={0}
          role="region"
          aria-label={t("runsTitle")}
          data-testid="hub-runs"
        >
          {data.connectorRuns.length === 0 ? (
            <p className="text-body text-ink-soft">{t("runsEmpty")}</p>
          ) : (
            <>
            <ul className="flex flex-col divide-y divide-rule text-compact sm:hidden">
              {data.connectorRuns.map((r) => (
                <li key={r.id} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-ink">{t(`connectors.${r.connectorId}.label`)}</span>
                    <span className="tabular-nums text-ink-soft">{fmtDate(r.importedAt)}</span>
                  </div>
                  <dl className="grid grid-cols-3 gap-2 text-ink-soft">
                    <div>
                      <dt>{t("runsCol.inserted")}</dt>
                      <dd className="tabular-nums font-medium text-ink">{r.inserted}</dd>
                    </div>
                    <div>
                      <dt>{t("runsCol.skipped")}</dt>
                      <dd className="tabular-nums font-medium text-ink">{r.skipped}</dd>
                    </div>
                    <div>
                      <dt>{t("runsCol.errors")}</dt>
                      <dd className="tabular-nums font-medium text-ink">{r.errors}</dd>
                    </div>
                  </dl>
                </li>
              ))}
            </ul>
            <table className="hidden w-full min-w-[560px] text-left text-compact sm:table">
              <thead className="text-ink-soft">
                <tr className="border-b border-rule">
                  <th className="py-2 font-medium">{t("runsCol.connector")}</th>
                  <th className="py-2 font-medium">{t("runsCol.when")}</th>
                  <th className="py-2 font-medium">{t("runsCol.inserted")}</th>
                  <th className="py-2 font-medium">{t("runsCol.skipped")}</th>
                  <th className="py-2 font-medium">{t("runsCol.errors")}</th>
                </tr>
              </thead>
              <tbody>
                {data.connectorRuns.map((r) => (
                  <tr key={r.id} className="border-b border-rule last:border-b-0">
                    <td className="py-2">{t(`connectors.${r.connectorId}.label`)}</td>
                    <td className="py-2 tabular-nums">{fmtDate(r.importedAt)}</td>
                    <td className="py-2 tabular-nums">{r.inserted}</td>
                    <td className="py-2 tabular-nums">{r.skipped}</td>
                    <td className="py-2 tabular-nums">{r.errors}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
