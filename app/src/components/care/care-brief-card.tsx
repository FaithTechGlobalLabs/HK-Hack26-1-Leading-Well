import { getLocale, getTranslations } from "next-intl/server";
import { SeverityBadge } from "@/components/care/severity-badge";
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
    stats.latestAttendanceRate == null ? t("stats.notAvailable") : `${Math.round(stats.latestAttendanceRate * 100)}%`;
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
            <p className="text-body font-semibold">{t("brief.signalsTitle")}</p>
            <ul className="flex flex-wrap gap-x-4 gap-y-1 text-body">
              {analysis.signals.map((s) => (
                <li key={s.code} className={s.level === "crisis" ? "font-medium text-destructive" : undefined}>
                  {t(`signals.${s.code}`)}
                </li>
              ))}
            </ul>
          </div>
        )}

        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {statItems.map(([label, value]) => (
            <div key={label} className="rounded-md bg-muted/40 p-3">
              <dt className="text-compact text-muted-foreground">{label}</dt>
              <dd className="text-title font-semibold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>

        {!compact && (
          <>
            <div className="flex flex-col gap-1">
              <p className="text-body font-semibold">{t("brief.suggestionsTitle")}</p>
              <ul className="list-disc pl-5 text-body">
                {analysis.suggestions.map((code) => (
                  <li key={code}>{t(`suggestions.${code}`)}</li>
                ))}
              </ul>
            </div>
            <div className="flex flex-col gap-1">
              <p className="text-body font-semibold">{t("brief.themesTitle")}</p>
              {analysis.themes.length ? (
                <ul className="flex flex-wrap gap-x-4 gap-y-1 text-body">
                  {analysis.themes.map((theme) => (
                    <li key={theme.tag}>
                      {tagLabel(theme.tag, locale)} · {theme.count}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-body text-muted-foreground">{t("brief.noThemes")}</p>
              )}
            </div>
            <p className="text-compact text-muted-foreground">{t("brief.note")}</p>
          </>
        )}
      </CardContent>
    </Card>
  );
}
