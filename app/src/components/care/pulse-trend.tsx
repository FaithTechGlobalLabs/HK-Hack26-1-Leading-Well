import { getTranslations } from "next-intl/server";
import { Bar } from "@/components/ui/bar";
import type { PulseWeek } from "@/lib/care/types";

export async function PulseTrend({ weeks }: { weeks: PulseWeek[] }) {
  const t = await getTranslations("care");
  return (
    <div className="flex flex-col gap-3" data-testid="pulse-trend">
      {weeks.map((week) => (
        <div key={week.start} className="flex items-center gap-3 text-sm">
          <span className="w-24 shrink-0 tabular-nums text-muted-foreground">{week.start.slice(0, 10)}</span>
          <div className="flex-1">
            <Bar value={week.avg != null ? week.avg / 5 : 0} tone={week.avg != null && week.avg <= 2 ? "warning" : "primary"} />
          </div>
          <span className="w-44 text-right text-muted-foreground">
            {week.avg != null
              ? `${week.avg.toFixed(1)} / 5 · ${t("trend.checkins", { n: week.count })}`
              : t("trend.notEnough", { n: week.count })}
          </span>
        </div>
      ))}
    </div>
  );
}
