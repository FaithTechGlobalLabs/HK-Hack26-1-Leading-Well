import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";
import { CareUnavailable } from "@/components/care/unavailable";
import { FollowUpStatusControls } from "@/components/care/follow-up-status-controls";
import { ActionForm } from "@/components/care/action-form";
import { HubImportForm } from "@/components/hub/import-form";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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

  const tiles: { label: string; value: number }[] = [
    { label: t("stats.linkedRecords"), value: data.stats.linkedRecords },
    { label: t("stats.connectorRuns"), value: data.stats.connectorRuns },
    { label: t("stats.openFollowUps"), value: data.stats.openFollowUps },
    { label: t("stats.teachingResources"), value: data.stats.teachingResources },
  ];

  return (
    <div className="mx-auto flex w-full max-w-[1140px] flex-col gap-6 px-4 py-8" data-testid="hub-page">
      <PageMasthead
        back={{ href: "/pastor/care", label: t("back") }}
        title={t("title")}
        lede={t("subtitle")}
        actions={
          <Link className={buttonVariants({ size: "sm", variant: "outline" })} href="/pastor">
            {t("catalogLink")}
          </Link>
        }
      />

      <StatStrip items={tiles} />

      <section className="flex flex-col gap-3">
        <div>
          <h2 className="font-display text-heading font-semibold text-ink">{t("connectorsTitle")}</h2>
          <p className="mt-1 text-body text-ink-soft">{t("connectorsHint")}</p>
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          {IMPORT_CONNECTORS.map((c) => {
            const lastRun = data.connectorRuns.find((r) => r.connectorId === c.id);
            const required = c.columns
              .filter((col) => col.required)
              .map((col) => col.name)
              .join(", ");
            return (
              <Card key={c.id} data-testid={`connector-${c.id}`}>
                <CardHeader className="p-5 pb-3">
                  <CardTitle>{t(`connectors.${c.id}.label`)}</CardTitle>
                  <CardDescription>{t(`connectors.${c.id}.hint`)}</CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-3 p-5 pt-0">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-body">
                    <a
                      className="inline-flex min-h-10 items-center text-body font-medium text-primary underline decoration-transparent underline-offset-4 transition-colors hover:decoration-primary"
                      href={`/api/care/template/${c.id}`}
                      download
                    >
                      {t("template")}
                    </a>
                    <span className="text-compact tabular-nums text-ink-soft">
                      {lastRun ? t("lastRun", { date: lastRun.importedAt.slice(0, 10) }) : t("neverRun")}
                    </span>
                  </div>
                  <details className="text-compact text-ink-soft">
                    <summary className="inline-flex min-h-8 cursor-pointer items-center gap-2 py-1 [&::-webkit-details-marker]:hidden">
                      {t("requiredColumns")}
                      <span aria-hidden>⌄</span>
                    </summary>
                    <p className="mt-1 rounded-[8px] bg-paper-deep/60 px-2.5 py-1.5">
                      <code>{required}</code>
                    </p>
                  </details>
                  <HubImportForm connectorId={c.id} sample={c.sample} />
                </CardContent>
              </Card>
            );
          })}

          <Card data-testid="connector-teaching_resources">
            <CardHeader className="p-5 pb-3">
              <CardTitle>{t("connectors.teaching_resources.label")}</CardTitle>
              <CardDescription>{t("connectors.teaching_resources.hint")}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap items-center justify-between gap-3 p-5 pt-0 text-body">
              <p className="tabular-nums text-ink-soft">{t("teachingCount", { n: data.stats.teachingResources })}</p>
              <Link className={buttonVariants({ size: "sm", variant: "outline" })} href="/pastor">
                {t("teachingOpen")}
              </Link>
            </CardContent>
          </Card>

          <Card className="bg-paper-deep/30">
            <CardContent className="p-5">
              <ul className="flex flex-col divide-y divide-rule">
                {PLANNED_CONNECTORS.map((c) => (
                  <li
                    key={c.id}
                    data-testid={`connector-${c.id}`}
                    className="flex flex-col gap-1 py-3 text-ink-soft first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between sm:gap-4"
                  >
                    <div className="min-w-0">
                      <p className="font-display text-title font-semibold text-ink-soft">{t(`connectors.${c.id}.label`)}</p>
                      <p className="text-body text-ink-soft">{t(`connectors.${c.id}.hint`)}</p>
                    </div>
                    <span className="shrink-0 rounded-[6px] bg-paper-deep px-2 py-0.5 text-compact font-medium text-ink-soft">
                      {t("plannedBadge")}
                    </span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </div>
      </section>

      <Card>
        <CardHeader>
          <CardTitle>{t("manualTitle")}</CardTitle>
          <CardDescription>{t("manualHint")}</CardDescription>
        </CardHeader>
        <CardContent>
          <ActionForm action={createHubManualStateAction} className="grid gap-3 md:grid-cols-3" testId="hub-manual-form" submitLabel={t("manualSubmit")}>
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
            <div className="flex flex-col gap-1">
              <Label htmlFor="manual-kind">{t("manualKind")}</Label>
              <Select id="manual-kind" name="kind" defaultValue="care_note">
                <option value="care_note">{tc("kinds.care_note")}</option>
                <option value="follow_up">{tc("kinds.follow_up")}</option>
                <option value="event">{tc("kinds.event")}</option>
              </Select>
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor="manual-title">{t("manualTitleLabel")}</Label>
              <Input id="manual-title" name="title" required maxLength={120} />
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor="manual-subject">{t("manualSubject")}</Label>
              <Input id="manual-subject" name="subject" maxLength={60} />
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor="manual-due">{t("manualDue")}</Label>
              <Input id="manual-due" name="due_at" type="date" />
            </div>
            <div className="flex flex-col gap-1 md:col-span-3">
              <Label htmlFor="manual-body">{t("manualBody")}</Label>
              <Textarea id="manual-body" name="body" maxLength={2000} />
            </div>
          </ActionForm>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("timelineTitle")}</CardTitle>
          <CardDescription>{t("timelineHint")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3" data-testid="hub-timeline">
          {data.timeline.length === 0 ? (
            <p className="text-body text-ink-soft">{t("timelineEmpty")}</p>
          ) : (
            <ul className="defer-render flex flex-col divide-y divide-rule text-body">
              {data.timeline.map((p) => {
                const e = p.evidence;
                const groupName = e.groupId ? groupNames.get(e.groupId) ?? e.groupId : t("churchWide");
                if (p.redacted) {
                  return (
                    <li key={e.id} className="my-2 rounded-[10px] bg-crisis-wash px-3 py-2.5 ring-1 ring-crisis/30">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="destructive">{t("safetyFlag")}</Badge>
                        <span className="text-compact tabular-nums text-ink-soft">{e.occurredAt.slice(0, 10)}</span>
                        <span className="text-compact text-ink-soft">{groupName}</span>
                      </div>
                    </li>
                  );
                }
                return (
                  <li
                    key={e.id}
                    className="grid gap-2 py-4 first:pt-0 last:pb-0 sm:grid-cols-[6rem_1fr]"
                    data-testid={e.kind === "follow_up" ? `follow-up-row-${e.id}` : undefined}
                  >
                    <span className="text-compact tabular-nums text-ink-soft">{e.occurredAt.slice(0, 10)}</span>
                    <div className="flex min-w-0 flex-col gap-2">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="text-compact font-medium text-ink-soft">{tc(`kinds.${e.kind}`)}</span>
                        <span className="text-compact text-ink-soft">{groupName}</span>
                        <span className="text-compact text-ink-soft">
                          {e.source.kind === "native" ? t("sourceNative") : t("sourceImport")}
                        </span>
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
                              <span className="text-compact tabular-nums text-ink-soft">{e.dueAt.slice(0, 10)}</span>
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
                              className="mt-1 rounded-[10px] bg-paper-deep/50 px-4 py-2 ring-1 ring-rule/70"
                            >
                              <p className="text-compact font-medium text-ink">{t("statusHistory")}</p>
                              <ol className="mt-1 flex flex-col gap-1 text-compact text-ink-soft">
                                {e.statusHistory.map((entry) => {
                                  const actor = actorLabel(entry);
                                  return (
                                    <li key={`${entry.status}-${entry.at}`} className="break-words">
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
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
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
            <table className="w-full text-left text-compact">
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
                    <td className="py-2 tabular-nums">{r.importedAt.slice(0, 10)}</td>
                    <td className="py-2 tabular-nums">{r.inserted}</td>
                    <td className="py-2 tabular-nums">{r.skipped}</td>
                    <td className="py-2 tabular-nums">{r.errors}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
