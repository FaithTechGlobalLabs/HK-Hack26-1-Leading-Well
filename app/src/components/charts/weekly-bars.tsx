import { cn } from "@/lib/utils";

export type WeeklyBarSeries = { name: string; color: string };
export type WeeklyBarRow = { label: string; values: number[] };

/** Nice axis ceiling so the tallest bar always ends on or below the top gridline. */
function niceScale(max: number) {
  if (max <= 0) return { top: 1, ticks: [1, 0] };
  const raw = max / 5;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const normalized = raw / magnitude;
  const step = (normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10) * magnitude;
  const top = Math.ceil(max / step) * step;
  const tickCount = Math.round(top / step);
  const ticks = Array.from({ length: tickCount + 1 }, (_, i) => top - i * step);
  return { top, ticks };
}

function formatTick(value: number) {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

/** Compact weekly bar chart with a data-fitted y-axis and mobile-safe category labels. */
export function WeeklyBars({
  rows,
  series,
  height = 190,
  legend = true,
  className,
}: {
  rows: WeeklyBarRow[];
  series: WeeklyBarSeries[];
  height?: number;
  legend?: boolean;
  className?: string;
}) {
  const max = Math.max(1, ...rows.flatMap((row) => row.values));
  const { top, ticks } = niceScale(max);

  return (
    <div className={cn("@container flex flex-col gap-2", className)}>
      {legend && series.length > 1 && (
        <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-compact text-ink-soft">
          {series.map((s) => (
            <li key={s.name} className="inline-flex items-center gap-1.5">
              <span aria-hidden className="size-2 rounded-full" style={{ backgroundColor: s.color }} />
              {s.name}
            </li>
          ))}
        </ul>
      )}
      <div className="flex gap-2">
        <div className="relative w-7 shrink-0" style={{ height }} aria-hidden>
          {ticks.map((tick) => (
            <span
              key={tick}
              className="absolute right-1 -translate-y-1/2 text-[11px] leading-none tabular-nums text-ink-soft"
              style={{ top: `${((top - tick) / top) * 100}%` }}
            >
              {formatTick(tick)}
            </span>
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <div className="relative" style={{ height }}>
            {ticks.map((tick) => (
              <div
                key={tick}
                aria-hidden
                className={cn("absolute inset-x-0 border-t", tick === 0 ? "border-rule" : "border-rule/60")}
                style={{ top: `${((top - tick) / top) * 100}%` }}
              />
            ))}
            <div className="absolute inset-0 flex items-end">
              {rows.map((row) => (
                <div
                  key={row.label}
                  className="flex h-full min-w-0 flex-1 items-end justify-center gap-[3px]"
                  title={`${row.label}: ${row.values.map((value, i) => `${series[i]?.name ?? ""} ${value}`).join(" · ")}`}
                >
                  {row.values.map((value, i) => (
                    <span
                      key={i}
                      className="block w-full max-w-[14px] rounded-t-[5px] transition-[height] duration-300 sm:max-w-[22px]"
                      style={{
                        height: value > 0 ? `${Math.max(1.5, (value / top) * 100)}%` : "0%",
                        backgroundColor: series[i]?.color,
                      }}
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>
          <div className="mt-1.5 flex" aria-hidden>
            {rows.map((row, i) => (
              <span
                key={row.label}
                className={cn(
                  "min-w-0 flex-1 text-center text-[11px] leading-none tabular-nums text-ink-soft",
                  (rows.length - 1 - i) % 2 !== 0 ? "hidden @[560px]:block" : "",
                )}
              >
                {row.label}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
