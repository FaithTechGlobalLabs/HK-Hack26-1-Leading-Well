import { CalendarClock, ClipboardCheck, Database, Heart, HeartPulse, Users } from "lucide-react";
import { Tag } from "@openuidev/react-ui";
import { getLocale, getTranslations } from "next-intl/server";
import { OpenUISteps } from "@/components/care/openui-steps";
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
  const statItems = [
    { label: t("stats.checkins"), value: stats.checkins, Icon: ClipboardCheck, tone: "bg-accent text-primary" },
    { label: t("stats.avgPulse"), value: avg, Icon: HeartPulse, tone: "bg-steady-wash text-success" },
    { label: t("stats.openPrayers"), value: stats.openPrayers, Icon: Heart, tone: "bg-watch-wash text-warning" },
    {
      label: t("stats.openFollowUps"),
      value: stats.openFollowUps,
      Icon: CalendarClock,
      tone: "bg-[oklch(0.95_0.03_300)] text-[oklch(0.5_0.18_300)]",
    },
    { label: t("stats.attendanceLatest"), value: attendance, Icon: Users, tone: "bg-accent text-primary" },
    { label: t("stats.hubRecords"), value: stats.hubRecords, Icon: Database, tone: "bg-paper-deep text-ink-soft" },
  ];
  const prayerTriage: [string, number][] = [
    [t("stats.watchPrayers"), stats.watchPrayers],
    [t("stats.concernPrayers"), stats.concernPrayers],
    [t("stats.crisisPrayers"), stats.crisisPrayers],
  ];

  return (
    <Card data-testid="care-brief" className="overflow-hidden">
      <CardHeader className="pulse-hero p-5 pb-5 sm:p-6 sm:pb-5">
        <span aria-hidden className="pointer-events-none absolute -top-16 -right-10 size-44 rounded-[50%] bg-[oklch(0.72_0.22_330/0.3)] blur-3xl" />
        <div className="relative flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-heading tracking-[-0.025em]">{title ?? t("brief.title")}</CardTitle>
          <SeverityBadge severity={analysis.severity} />
        </div>
        <CardDescription className="relative mt-2 text-prose leading-relaxed text-ink">{summary}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5 p-5 pt-0 sm:p-6 sm:pt-0">
        {!!analysis.signals.length && (
          <div className="flex flex-col gap-1.5">
            <p className="text-compact font-semibold tracking-wide text-ink-soft uppercase">{t("brief.signalsTitle")}</p>
            <ul className="flex flex-wrap gap-1.5">
              {analysis.signals.map((s) => (
                <li key={s.code} className="inline-flex">
                  <Tag variant={s.level === "crisis" ? "danger" : "neutral"} size="sm" text={t(`signals.${s.code}`)} />
                </li>
              ))}
            </ul>
          </div>
        )}

        <StatStrip
          variant="wells"
          items={statItems.map(({ label, value, Icon, tone }) => ({
            label,
            value,
            tone,
            icon: <Icon className="size-4" />,
          }))}
        />

        <p className="flex flex-wrap gap-x-4 gap-y-1 text-compact text-ink-soft">
          {prayerTriage.map(([label, value]) => (
            <span key={label} className="tabular-nums">
              {label}{locale === "en" ? ": " : "："}
              <span className="font-semibold text-ink">{value}</span>
            </span>
          ))}
        </p>

        {!compact && (
          <>
            <div className="flex flex-col gap-2">
              <p className="text-body font-semibold text-ink">{t("brief.suggestionsTitle")}</p>
              <OpenUISteps items={analysis.suggestions.map((code) => ({ title: t(`suggestions.${code}`) }))} />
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
