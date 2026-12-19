import { getTranslations } from "next-intl/server";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
  const zh = locale.startsWith("zh");
  const empty = t("notAvailable");
  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-compact font-medium text-muted-foreground">{t("summaryFlags")}</p>
            <p className="text-heading font-semibold">{scorecard.flags.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-compact font-medium text-muted-foreground">{t("summaryContact")}</p>
            <p className="text-heading font-semibold">{pct(scorecard.contactRate48h, empty)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-compact font-medium text-muted-foreground">{t("summaryOpenFlags")}</p>
            <p className="text-heading font-semibold">{scorecard.openFlags.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-compact font-medium text-muted-foreground">{t("summaryMatched")}</p>
            <p className="text-heading font-semibold">
              {scorecard.survey.matchedPairs}/{scorecard.survey.invitedLeaders}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t("flagsTitle")}</CardTitle>
          <CardDescription>{t("flagsHint")}</CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary" tabIndex={0} role="region" aria-label={t("flagsTitle")}>
          <table className="w-full min-w-[36rem] text-compact" data-testid="scorecard-flags">
            <thead>
              <tr className="border-b text-left text-muted-foreground">
                <th className="py-2 pr-3 font-medium">{t("colFlag")}</th>
                <th className="py-2 pr-3 font-medium">{t("colGroup")}</th>
                <th className="py-2 pr-3 font-medium">{t("colCreated")}</th>
                <th className="py-2 pr-3 font-medium">{t("colFirstContact")}</th>
                <th className="py-2 pr-3 font-medium">{t("colHours")}</th>
                <th className="py-2 font-medium">{t("col48h")}</th>
              </tr>
            </thead>
            <tbody>
              {scorecard.flags.map((f) => (
                <tr key={f.flagId} className="border-b last:border-0">
                  <td className="py-2 pr-3">{t(`flagKind.${f.kind}`)}</td>
                  <td className="py-2 pr-3">{groupNames[f.groupId] ?? f.groupId}</td>
                  <td className="py-2 pr-3 tabular-nums">{f.createdAt.slice(0, 16).replace("T", " ")}</td>
                  <td className="py-2 pr-3 tabular-nums">{f.firstContactAt ? f.firstContactAt.slice(0, 16).replace("T", " ") : t("noContact")}</td>
                  <td className="py-2 pr-3 tabular-nums">{hours(f.hoursToFirstContact, empty)}</td>
                  <td className="py-2">
                    <Badge variant={f.met48h ? "success" : f.open ? "warning" : "destructive"} data-testid={`flag-48h-${f.flagId}`}>
                      {f.met48h ? t("met48h") : f.open ? t("openBadge") : t("missed48h")}
                    </Badge>
                  </td>
                </tr>
              ))}
              {scorecard.flags.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-4 text-muted-foreground">
                    {t("noFlags")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
          {scorecard.openFlags.length > 0 && (
            <div className="mt-4 border-t pt-4" data-testid="scorecard-open-flags">
              <p className="text-body font-medium">{t("openFlagsTitle")}</p>
              <ul className="mt-1 list-disc pl-5 text-body">
                {scorecard.openFlags.map((f) => (
                  <li key={f.flagId}>
                    {t(`flagKind.${f.kind}`)} · {groupNames[f.groupId] ?? f.groupId} · {f.createdAt.slice(0, 10)}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("weeksTitle")}</CardTitle>
          <CardDescription>{t("weeksHint")}</CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary" tabIndex={0} role="region" aria-label={t("weeksTitle")}>
          <table className="w-full min-w-[36rem] text-compact" data-testid="scorecard-weeks">
            <thead>
              <tr className="border-b text-left text-muted-foreground">
                <th className="py-2 pr-3 font-medium">{t("colWeek")}</th>
                <th className="py-2 pr-3 font-medium">{t("colLeaders")}</th>
                <th className="py-2 pr-3 font-medium">{t("colCheckinRate")}</th>
                <th className="py-2 pr-3 font-medium">{t("colMemberPrayers")}</th>
                <th className="py-2 pr-3 font-medium">{t("colAnswered")}</th>
                <th className="py-2 pr-3 font-medium">{t("colPrayed")}</th>
                <th className="py-2 font-medium">{t("colGroupsPrayer")}</th>
              </tr>
            </thead>
            <tbody>
              {scorecard.weeks.map((w) => (
                <tr key={w.weekStart} className="border-b last:border-0">
                  <td className="py-2 pr-3 tabular-nums">{w.weekStart.slice(0, 10)}</td>
                  <td className="py-2 pr-3 tabular-nums">
                    {w.leadersCheckedIn}/{w.activeLeaders}
                  </td>
                  <td className="py-2 pr-3 tabular-nums">{pct(w.leaderCheckinRate, empty)}</td>
                  <td className="py-2 pr-3 tabular-nums">{w.memberPrayers}</td>
                  <td className="py-2 pr-3 tabular-nums">{w.answeredPrayers}</td>
                  <td className="py-2 pr-3 tabular-nums">{w.prayedCount}</td>
                  <td className="py-2 tabular-nums">
                    {w.activeGroupsWithPrayer}/{w.activeGroups}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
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
          <table className="w-full min-w-[36rem] text-compact" data-testid="scorecard-survey">
            <thead>
              <tr className="border-b text-left text-muted-foreground">
                <th className="py-2 pr-3 font-medium">{t("colItem")}</th>
                <th className="py-2 pr-3 font-medium">{t("colBefore")}</th>
                <th className="py-2 pr-3 font-medium">{t("colAfter")}</th>
                <th className="py-2 font-medium">{t("colDelta")}</th>
              </tr>
            </thead>
            <tbody>
              {scorecard.survey.items.map((i) => (
                <tr key={i.itemKey} className="border-b last:border-0">
                  <td className="py-2 pr-3">{zh ? t(`surveyItems.${i.itemKey}`) : t(`surveyItems.${i.itemKey}`)}</td>
                  <td className="py-2 pr-3 tabular-nums">{i.beforeMean ?? empty}</td>
                  <td className="py-2 pr-3 tabular-nums">{i.afterMean ?? empty}</td>
                  <td className="py-2 tabular-nums">{i.delta == null ? empty : i.delta > 0 ? `+${i.delta}` : i.delta}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
