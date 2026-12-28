import { getLocale, getTranslations } from "next-intl/server";
import { SeverityBadge } from "@/components/care/severity-badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StatStrip } from "@/components/ui/stat-strip";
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
    [t("stats.watchPrayers"), stats.watchPrayers],
    [t("stats.concernPrayers"), stats.concernPrayers],
    [t("stats.crisisPrayers"), stats.crisisPrayers],
  ];

  return (
    <Card data-testid="care-brief">
      <CardHeader className="p-5 pb-4 sm:p-6 sm:pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-heading">{title ?? t("brief.title")}</CardTitle>
          <SeverityBadge severity={analysis.severity} />
        </div>
        <CardDescription className="mt-2 text-prose leading-relaxed text-ink">{summary}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5 p-5 pt-0 sm:p-6 sm:pt-0">
        {!!analysis.signals.length && (
          <div className="flex flex-col gap-1">
            <p className="text-body font-semibold text-ink">{t("brief.signalsTitle")}</p>
            <ul className="flex flex-wrap gap-x-4 gap-y-1 text-body">
              {analysis.signals.map((s) => (
                <li key={s.code} className={s.level === "crisis" ? "font-medium text-destructive" : "text-ink"}>
                  {t(`signals.${s.code}`)}
                </li>
              ))}
            </ul>
          </div>
        )}

        <StatStrip variant="wells" items={statItems.map(([label, value]) => ({ label, value }))} />

        {!compact && (
          <>
            <div className="flex flex-col gap-1">
              <p className="text-body font-semibold text-ink">{t("brief.suggestionsTitle")}</p>
              <ol className="list-decimal space-y-1 pl-5 text-body text-ink marker:text-brass">
                {analysis.suggestions.map((code) => (
                  <li key={code}>{t(`suggestions.${code}`)}</li>
                ))}
              </ol>
            </div>
            <div className="flex flex-col gap-1">
              <p className="text-body font-semibold text-ink">{t("brief.themesTitle")}</p>
              {analysis.themes.length ? (
                <ul className="flex flex-wrap gap-x-4 gap-y-1 text-body">
                  {analysis.themes.map((theme) => (
                    <li key={theme.tag} className="text-ink">
                      {tagLabel(theme.tag, locale)} · {theme.count}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-body text-ink-soft">{t("brief.noThemes")}</p>
              )}
            </div>
            <p className="text-compact text-ink-soft">{t("brief.note")}</p>
          </>
        )}
      </CardContent>
    </Card>
  );
}
