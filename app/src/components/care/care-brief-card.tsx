import { getLocale, getTranslations } from "next-intl/server";
import { SeverityBadge } from "@/components/care/severity-badge";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { localized } from "@/lib/care/text";
import type { CareAnalysis } from "@/lib/care/types";
import { tagLabel } from "@/lib/taxonomy";

export async function CareBriefCard({
  analysis,
  title,
  compact,
}: {
  analysis: CareAnalysis;
  title?: string;
  compact?: boolean;
}) {
  const t = await getTranslations("care");
  const locale = await getLocale();
  const summary = localized(analysis.summary, locale === "en" ? "en" : "zh-Hant");
  const stats = analysis.stats;
  const avg = stats.avgComposite == null ? t("stats.avgHidden") : `${stats.avgComposite.toFixed(1)} / 5`;
  const attendance =
    stats.latestAttendanceRate == null ? "—" : `${Math.round(stats.latestAttendanceRate * 100)}%`;
  const statItems: [string, string | number][] = [
    [t("stats.checkins"), stats.checkins],
    [t("stats.avgPulse"), avg],
    [t("stats.openPrayers"), stats.openPrayers],
    [t("stats.openFollowUps"), stats.openFollowUps],
    [t("stats.attendanceLatest"), attendance],
    [t("stats.hubRecords"), stats.hubRecords],
  ];

  return (
    <Card data-testid="care-brief">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle>{title ?? t("brief.title")}</CardTitle>
          <SeverityBadge severity={analysis.severity} />
        </div>
        <CardDescription>{summary}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {!!analysis.signals.length && (
          <div className="flex flex-col gap-1">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{t("brief.signalsTitle")}</p>
            <div className="flex flex-wrap gap-1.5">
              {analysis.signals.map((s) => (
                <Badge key={s.code} variant={s.level === "crisis" ? "destructive" : s.level === "concern" ? "warning" : "outline"}>
                  {t(`signals.${s.code}`)}
                </Badge>
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {statItems.map(([label, value]) => (
            <div key={label} className="rounded-lg border bg-muted/30 p-3">
              <p className="text-xs text-muted-foreground">{label}</p>
              <p className="text-lg font-semibold tabular-nums">{value}</p>
            </div>
          ))}
        </div>

        {!compact && (
          <>
            <div className="flex flex-col gap-1">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{t("brief.suggestionsTitle")}</p>
              <ul className="list-disc pl-5 text-sm">
                {analysis.suggestions.map((code) => (
                  <li key={code}>{t(`suggestions.${code}`)}</li>
                ))}
              </ul>
            </div>
            <div className="flex flex-col gap-1">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{t("brief.themesTitle")}</p>
              {analysis.themes.length ? (
                <div className="flex flex-wrap gap-1.5">
                  {analysis.themes.map((theme) => (
                    <Badge key={theme.tag} variant="secondary">
                      {tagLabel(theme.tag, locale)} · {theme.count}
                    </Badge>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">{t("brief.noThemes")}</p>
              )}
            </div>
            <p className="text-xs text-muted-foreground">{t("brief.note")}</p>
          </>
        )}
      </CardContent>
    </Card>
  );
}
