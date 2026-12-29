import { getTranslations } from "next-intl/server";
import type { PulseWeek } from "@/lib/care/types";

export async function PulseTrend({ weeks }: { weeks: PulseWeek[] }) {
  const t = await getTranslations("care");
  const peak = Math.max(1, ...weeks.map((week) => week.count));

  return (
    <div className="flex flex-col gap-3" data-testid="pulse-trend">
      <div className="flex h-28 gap-2" aria-hidden>
        <div className="flex w-6 shrink-0 flex-col justify-between text-right text-compact tabular-nums text-ink-soft">
          <span>{peak}</span>
          <span>{Math.round(peak / 2)}</span>
          <span>0</span>
        </div>
        <div className="relative flex flex-1 items-end gap-2 border-b border-rule">
          <div className="pointer-events-none absolute inset-x-0 top-0 border-t border-dashed border-rule" />
          <div className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-dashed border-rule" />
          {weeks.map((week) => (
            <div key={week.start} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
              {week.avg != null && (
                <span className="text-compact font-semibold tabular-nums text-primary">{week.avg.toFixed(1)}</span>
              )}
              {week.count > 0 ? (
                <span
                  className="w-full max-w-8 rounded-t-[6px] bg-gradient-to-t from-[oklch(0.55_0.21_263)] to-[oklch(0.64_0.17_275)]"
                  style={{ height: `${Math.max(12, Math.round((week.count / peak) * 68))}%` }}
                />
              ) : (
                <span className="h-1 w-full max-w-8 rounded-full bg-paper-deep" />
              )}
            </div>
          ))}
        </div>
      </div>
      <div className="ml-8 flex justify-between text-compact tabular-nums text-ink-soft" aria-hidden>
        {weeks.map((week) => (
          <span key={week.start}>{week.start.slice(5, 10)}</span>
        ))}
      </div>
      <p className="text-compact text-ink-soft">{t("trend.building")}</p>
    </div>
  );
}
