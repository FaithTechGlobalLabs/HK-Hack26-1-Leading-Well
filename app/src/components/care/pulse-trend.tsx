import { getTranslations } from "next-intl/server";
import { Bar } from "@/components/ui/bar";
import type { PulseWeek } from "@/lib/care/types";

export async function PulseTrend({ weeks }: { weeks: PulseWeek[] }) {
  const t = await getTranslations("care");
  return (
    <div className="flex flex-col gap-3" data-testid="pulse-trend">
      {weeks.map((week) => {
        const summary =
          week.avg != null
            ? `${week.avg.toFixed(1)} / 5 · ${t("trend.checkins", { n: week.count })}`
            : t("trend.notEnough", { n: week.count });
        return (
          <div key={week.start} className="flex flex-col gap-1 text-body sm:flex-row sm:items-center sm:gap-3">
            <span className="shrink-0 tabular-nums text-muted-foreground sm:w-24">{week.start.slice(0, 10)}</span>
            <div className="w-full min-w-0 flex-1">
              <Bar
                value={week.avg != null ? week.avg / 5 : 0}
                tone={week.avg != null && week.avg <= 2 ? "warning" : "primary"}
                label={`${week.start.slice(0, 10)}: ${summary}`}
              />
            </div>
            <span className="text-muted-foreground sm:w-44 sm:text-right">{summary}</span>
          </div>
        );
      })}
    </div>
  );
}
