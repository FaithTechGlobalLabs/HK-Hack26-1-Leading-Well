import { getFormatter, getTranslations } from "next-intl/server";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  TABLE_CONTAINER_CLASS,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/openui-table";
import type { PilotScorecard } from "@/lib/pilot/scorecard";

function pct(value: number | null, empty: string): string {
  return value == null ? empty : `${Math.round(value * 100)}%`;
}

function hours(value: number | null, empty: string): string {
  return value == null ? empty : `${value.toFixed(1)} h`;
}

export async function Scorecard({
  scorecard,
  locale,
  groupNames = {},
}: {
  scorecard: PilotScorecard;
  locale: string;
  groupNames?: Record<string, string>;
}) {
  const t = await getTranslations("scorecard");
  const format = await getFormatter();
  const zh = locale.startsWith("zh");
  const empty = t("notAvailable");
  const stamp = (iso: string | null) =>
    iso ? format.dateTime(new Date(iso), { dateStyle: "medium", timeStyle: "short" }) : t("noContact");
  const legacyRate = scorecard.legacy ? scorecard.legacy.contactRate48h : scorecard.contactRate48h;
  const outreach = scorecard.outreach;
  const support = scorecard.supportResponse;

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Card>
          <CardContent className="p-4">
            <p className="text-compact font-medium text-ink-soft">{t("summaryLegacyContact")}</p>
            <p className="mt-1 font-display text-display font-semibold text-ink tabular-nums" data-testid="scorecard-legacy-rate">
              {pct(legacyRate, empty)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-compact font-medium text-ink-soft">{t("summaryContact")}</p>
            <p className="mt-1 font-display text-display font-semibold text-ink tabular-nums" data-testid="scorecard-leader-confirmed-rate">
              {pct(outreach?.contactRate48h ?? null, empty)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-compact font-medium text-ink-soft">{t("summaryFlags")}</p>
            <p className="mt-1 font-display text-display font-semibold text-ink tabular-nums">{scorecard.flags.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-compact font-medium text-ink-soft">{t("summaryOpenFlags")}</p>
            <p className="mt-1 font-display text-display font-semibold text-ink tabular-nums">{scorecard.openFlags.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-compact font-medium text-ink-soft">{t("summaryMatched")}</p>
            <p className="mt-1 font-display text-display font-semibold text-ink tabular-nums">
              {scorecard.survey.matchedPairs}/{scorecard.survey.invitedLeaders}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-col gap-1 text-body text-ink-soft">
        <p data-testid="scorecard-outreach-line">
          {t("outreachLine", {
            met: outreach?.met48hCount ?? 0,
            reachable: outreach?.reachableCount ?? 0,
            unconfirmed: outreach?.unconfirmedCount ?? 0,
            legacyOnly: outreach?.legacyOnlyMetCount ?? 0,
          })}
        </p>
        <p data-testid="scorecard-open-invitations-line">
          {t("openInvitationLine", { count: outreach?.openInvitationCount ?? 0 })}
        </p>
        <p data-testid="scorecard-support-response-line">
          {t("supportLine", {
            resolved: support?.resolvedWithin48h ?? 0,
            count: support?.count ?? 0,
            median: hours(support?.medianHoursToResolve ?? null, empty),
          })}
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t("flagsTitle")}</CardTitle>
          <CardDescription>{t("flagsHint")}</CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary" tabIndex={0} role="region" aria-label={t("flagsTitle")}>
          <Table data-testid="scorecard-flags" className="w-full min-w-[36rem]" containerClassName={TABLE_CONTAINER_CLASS}>
            <TableHeader>
              <TableRow>
                <TableHead>{t("colFlag")}</TableHead>
                <TableHead>{t("colGroup")}</TableHead>
                <TableHead>{t("colCreated")}</TableHead>
                <TableHead>{t("colFirstContact")}</TableHead>
                <TableHead>{t("colHours")}</TableHead>
                <TableHead>{t("col48h")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {scorecard.flags.map((f) => (
                <TableRow key={f.flagId}>
                  <TableCell>{t(`flagKind.${f.kind}`)}</TableCell>
                  <TableCell>{groupNames[f.groupId] ?? f.groupId}</TableCell>
                  <TableCell className="tabular-nums">{stamp(f.createdAt)}</TableCell>
                  <TableCell className="tabular-nums">{stamp(f.firstContactAt)}</TableCell>
                  <TableCell className="tabular-nums">{hours(f.hoursToFirstContact, empty)}</TableCell>
                  <TableCell>
                    <Badge variant={f.met48h ? "success" : f.open ? "warning" : "destructive"} data-testid={`flag-48h-${f.flagId}`}>
                      {f.met48h ? t("met48h") : f.open ? t("openBadge") : t("missed48h")}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
              {scorecard.flags.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="text-ink-soft">
                    {t("noFlags")}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("weeksTitle")}</CardTitle>
          <CardDescription>{t("weeksHint")}</CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary" tabIndex={0} role="region" aria-label={t("weeksTitle")}>
          <Table data-testid="scorecard-weeks" className="w-full min-w-[36rem]" containerClassName={TABLE_CONTAINER_CLASS}>
            <TableHeader>
              <TableRow>
                <TableHead>{t("colWeek")}</TableHead>
                <TableHead>{t("colLeaders")}</TableHead>
                <TableHead>{t("colCheckinRate")}</TableHead>
                <TableHead>{t("colMemberPrayers")}</TableHead>
                <TableHead>{t("colAnswered")}</TableHead>
                <TableHead>{t("colPrayed")}</TableHead>
                <TableHead>{t("colGroupsPrayer")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {scorecard.weeks.map((w) => (
                <TableRow key={w.weekStart}>
                  <TableCell className="tabular-nums">{w.weekStart.slice(0, 10)}</TableCell>
                  <TableCell className="tabular-nums">
                    {w.leadersCheckedIn}/{w.activeLeaders}
                  </TableCell>
                  <TableCell className="tabular-nums">{pct(w.leaderCheckinRate, empty)}</TableCell>
                  <TableCell className="tabular-nums">{w.memberPrayers}</TableCell>
                  <TableCell className="tabular-nums">{w.answeredPrayers}</TableCell>
                  <TableCell className="tabular-nums">{w.prayedCount}</TableCell>
                  <TableCell className="tabular-nums">
                    {w.activeGroupsWithPrayer}/{w.activeGroups}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("surveyTitle")}</CardTitle>
          <CardDescription>
            {t("surveySummary", {
              invited: scorecard.survey.invitedLeaders,
              before: scorecard.survey.beforeCount,
              after: scorecard.survey.afterCount,
              matched: scorecard.survey.matchedPairs,
            })}
          </CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary" tabIndex={0} role="region" aria-label={t("surveyTitle")}>
          <Table data-testid="scorecard-survey" className="w-full min-w-[36rem]" containerClassName={TABLE_CONTAINER_CLASS}>
            <TableHeader>
              <TableRow>
                <TableHead>{t("colItem")}</TableHead>
                <TableHead>{t("colBefore")}</TableHead>
                <TableHead>{t("colAfter")}</TableHead>
                <TableHead>{t("colDelta")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {scorecard.survey.items.map((i) => (
                <TableRow key={i.itemKey}>
                  <TableCell>{zh ? t(`surveyItems.${i.itemKey}`) : t(`surveyItems.${i.itemKey}`)}</TableCell>
                  <TableCell className="tabular-nums">{i.beforeMean ?? empty}</TableCell>
                  <TableCell className="tabular-nums">{i.afterMean ?? empty}</TableCell>
                  <TableCell className="tabular-nums">
                    {i.delta == null ? (
                      empty
                    ) : (
                      <span
                        className={`inline-flex min-w-10 justify-center rounded-[6px] px-2 py-0.5 text-compact font-medium ${
                          i.delta > 0
                            ? "bg-steady-wash text-success"
                            : i.delta < 0
                              ? "bg-crisis-wash text-destructive"
                              : "bg-paper-deep text-ink-soft"
                        }`}
                      >
                        {i.delta > 0 ? `+${i.delta}` : i.delta}
                      </span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
