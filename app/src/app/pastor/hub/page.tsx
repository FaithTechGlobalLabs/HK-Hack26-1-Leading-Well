import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";
import { CareUnavailable } from "@/components/care/unavailable";
import { ActionButton, ActionForm } from "@/components/care/action-form";
import { ConnectorSetup } from "@/components/hub/connector-setup";
import { HubImportForm } from "@/components/hub/import-form";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { IMPORT_CONNECTORS, PLANNED_CONNECTORS } from "@/lib/care/connectors";
import { getHubPageData } from "@/lib/care/service";
import type { FollowUpStatus } from "@/lib/care/types";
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
  const connectorSources = repo.connectors ? await repo.connectors.listSources() : [];
  const t = await getTranslations("hub");
  const tc = await getTranslations("care");
  const format = await getFormatter();
  const statusLabel = (status: FollowUpStatus) => {
    if (status === "done") return t("done");
    if (status === "contacted") return t("contacted");
    return t("open");
  };
  const groupNames = new Map(data.groups.map((g) => [g.id, g.name]));

  const tiles: [string, number][] = [
    [t("stats.linkedRecords"), data.stats.linkedRecords],
    [t("stats.connectorRuns"), data.stats.connectorRuns],
    [t("stats.openFollowUps"), data.stats.openFollowUps],
    [t("stats.teachingResources"), data.stats.teachingResources],
  ];

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8" data-testid="hub-page">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link href="/pastor/care" className="inline-flex min-h-6 items-center text-body text-muted-foreground hover:underline">
            ← {t("back")}
          </Link>
          <h1 className="text-heading font-bold">{t("title")}</h1>
          <p className="text-body text-muted-foreground">{t("subtitle")}</p>
        </div>
        <Link className={buttonVariants({ size: "sm", variant: "outline" })} href="/pastor">
          {t("catalogLink")}
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {tiles.map(([label, value]) => (
          <Card key={label}>
            <CardContent className="p-4">
              <p className="text-compact text-muted-foreground">{label}</p>
              <p className="text-heading font-semibold tabular-nums">{value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <section className="flex flex-col gap-3">
        <div>
          <h2 className="text-title font-semibold">{t("connectorsTitle")}</h2>
          <p className="text-body text-muted-foreground">{t("connectorsHint")}</p>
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
                <CardHeader>
                  <CardTitle>{t(`connectors.${c.id}.label`)}</CardTitle>
                  <CardDescription>{t(`connectors.${c.id}.hint`)}</CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-3">
                  <details className="text-compact text-muted-foreground">
                    <summary className="inline-flex min-h-6 cursor-pointer items-center py-1">{t("requiredColumns")}</summary>
                    <p className="mt-1">
                      <code>{required}</code>
                    </p>
                  </details>
                  <div className="flex flex-wrap items-center gap-3 text-body">
                    <a className="inline-flex min-h-6 items-center underline" href={`/api/care/template/${c.id}`} download>
                      {t("template")}
                    </a>
                    <span className="text-muted-foreground">
                      {lastRun ? t("lastRun", { date: lastRun.importedAt.slice(0, 10) }) : t("neverRun")}
                    </span>
                  </div>
                  <HubImportForm connectorId={c.id} sample={c.sample} />
                </CardContent>
              </Card>
            );
          })}

          <Card data-testid="connector-teaching_resources">
            <CardHeader>
              <CardTitle>{t("connectors.teaching_resources.label")}</CardTitle>
              <CardDescription>{t("connectors.teaching_resources.hint")}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3 text-body">
              <p>{t("teachingCount", { n: data.stats.teachingResources })}</p>
              <div>
                <Link className={buttonVariants({ size: "sm", variant: "outline" })} href="/pastor">
                  {t("teachingOpen")}
                </Link>
              </div>
            </CardContent>
          </Card>

          <div className="flex flex-col gap-1 lg:col-span-2">
            <h3 className="text-title font-semibold">{t("connectorSetupTitle")}</h3>
            <p className="text-body text-muted-foreground">{t("connectorSetupHint")}</p>
          </div>
          <ConnectorSetup sources={connectorSources} unavailable={!repo.connectors} />

          {PLANNED_CONNECTORS.map((c) => (
            <Card key={c.id} data-testid={`connector-${c.id}`} className="bg-muted/30">
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle>{t(`connectors.${c.id}.label`)}</CardTitle>
                  <span className="text-compact text-muted-foreground">{t("plannedBadge")}</span>
                </div>
                <CardDescription>{t(`connectors.${c.id}.hint`)}</CardDescription>
              </CardHeader>
            </Card>
          ))}
        </div>
      </section>

      <Card>
        <CardHeader>
          <CardTitle>{t("manualTitle")}</CardTitle>
          <CardDescription>{t("manualHint")}</CardDescription>
        </CardHeader>
        <CardContent>
          <ActionForm action={createHubManualStateAction} className="grid gap-3 md:grid-cols-2" testId="hub-manual-form" submitLabel={t("manualSubmit")}>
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
            <div className="flex flex-col gap-1 md:col-span-2">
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
            <p className="text-body text-muted-foreground">{t("timelineEmpty")}</p>
          ) : (
            <ul className="flex flex-col divide-y text-body">
              {data.timeline.map((p) => {
                const e = p.evidence;
                const groupName = e.groupId ? groupNames.get(e.groupId) ?? e.groupId : t("churchWide");
                if (p.redacted) {
                  return (
                    <li key={e.id} className="my-2 rounded-md bg-destructive/5 p-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="destructive">{t("safetyFlag")}</Badge>
                        <span className="text-compact text-muted-foreground">{e.occurredAt.slice(0, 10)}</span>
                        <span className="text-compact text-muted-foreground">{groupName}</span>
                      </div>
                    </li>
                  );
                }
                return (
                  <li
                    key={e.id}
                    className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0"
                    data-testid={e.kind === "follow_up" ? `follow-up-row-${e.id}` : undefined}
                  >
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="text-compact text-muted-foreground">{tc(`kinds.${e.kind}`)}</span>
                      <span className="text-compact text-muted-foreground">{e.occurredAt.slice(0, 10)}</span>
                      <span className="text-compact text-muted-foreground">{groupName}</span>
                      <span className="text-compact text-muted-foreground">
                        {e.source.kind === "native" ? t("sourceNative") : t("sourceImport")}
                      </span>
                      {e.kind === "follow_up" && (
                        <span className="text-compact font-medium" data-testid={`follow-up-status-${e.id}`}>
                          {statusLabel(e.status)}
                        </span>
                      )}
                    </div>
                    {p.displayName && <p className="font-medium">{p.displayName}</p>}
                    {e.kind === "care_note" && (
                      <>
                        <p className="font-medium">{e.title}</p>
                        <p>{p.body}</p>
                      </>
                    )}
                    {e.kind === "follow_up" && (
                      <>
                        <p className="font-medium">{e.title}</p>
                        <span className="text-muted-foreground">{e.dueAt.slice(0, 10)}</span>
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
                      </>
                    )}
                    {e.kind === "event" && (
                      <>
                        <p className="font-medium">{e.title}</p>
                        <span className="text-muted-foreground">{e.location}</span>
                      </>
                    )}
                    {e.kind === "attendance" && (
                      <>
                        <p className="font-medium">{e.eventName}</p>
                        <span className="text-muted-foreground">
                          {e.attended}
                          {e.invited != null ? ` / ${e.invited}` : ""}
                        </span>
                      </>
                    )}
                    {e.kind === "support_request" && p.body && <p>{p.body}</p>}
                    {e.kind === "checkin" && p.body && <p>{p.body}</p>}
                    {e.kind === "prayer" && <p>{p.body}</p>}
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
        <CardContent className="overflow-x-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary" tabIndex={0} role="region" aria-label={t("runsTitle")} data-testid="hub-runs">
          {data.connectorRuns.length === 0 ? (
            <p className="text-body text-muted-foreground">{t("runsEmpty")}</p>
          ) : (
            <table className="w-full text-left text-compact">
              <thead className="text-muted-foreground">
                <tr>
                  <th className="py-1 font-medium">{t("runsCol.connector")}</th>
                  <th className="py-1 font-medium">{t("runsCol.when")}</th>
                  <th className="py-1 font-medium">{t("runsCol.inserted")}</th>
                  <th className="py-1 font-medium">{t("runsCol.skipped")}</th>
                  <th className="py-1 font-medium">{t("runsCol.errors")}</th>
                </tr>
              </thead>
              <tbody>
                {data.connectorRuns.map((r) => (
                  <tr key={r.id} className="border-t">
                    <td className="py-1.5">{t(`connectors.${r.connectorId}.label`)}</td>
                    <td className="py-1.5 tabular-nums">{r.importedAt.slice(0, 10)}</td>
                    <td className="py-1.5 tabular-nums">{r.inserted}</td>
                    <td className="py-1.5 tabular-nums">{r.skipped}</td>
                    <td className="py-1.5 tabular-nums">{r.errors}</td>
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
