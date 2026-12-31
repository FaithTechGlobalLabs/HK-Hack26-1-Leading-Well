import { getTranslations } from "next-intl/server";
import { WeeklyBars } from "@/components/charts/weekly-bars";
import type { PulseWeek } from "@/lib/care/types";

export async function PulseTrend({ weeks }: { weeks: PulseWeek[] }) {
  const t = await getTranslations("care");
  const series = t("journey.checkins");

  return (
    <div className="flex flex-col gap-3" data-testid="pulse-trend">
      <WeeklyBars
        rows={weeks.map((week) => ({ label: week.start.slice(5, 10), values: [week.count] }))}
        series={[{ name: series, color: "oklch(0.606 0.25 292)" }]}
        height={160}
        legend={false}
      />
      <p className="text-compact text-ink-soft">{t("trend.building")}</p>
    </div>
  );
}
