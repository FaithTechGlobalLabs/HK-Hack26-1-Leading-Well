"use client";

import { BarChartCondensed } from "@openuidev/react-ui";

export type OpenUIBarRow = { category: string; [series: string]: string | number | null };

/** Thin client boundary around OpenUI's bar chart so server pages can pass plain rows. */
export function OpenUIBarChart({
  data,
  height = 180,
  palette,
  legend = true,
  showYAxis = true,
  xAxisLabel,
  yAxisLabel,
  maxBarWidth = 32,
  barRadius = 6,
  yTickCount = 4,
  className,
}: {
  data: OpenUIBarRow[];
  height?: number;
  palette?: string[];
  legend?: boolean;
  showYAxis?: boolean;
  xAxisLabel?: string;
  yAxisLabel?: string;
  maxBarWidth?: number;
  barRadius?: number;
  yTickCount?: number;
  className?: string;
}) {
  return (
    <div className={className}>
      <BarChartCondensed
        data={data}
        categoryKey="category"
        height={height}
        customPalette={palette}
        legend={legend}
        showYAxis={showYAxis}
        grid
        xAxisLabel={xAxisLabel}
        yAxisLabel={yAxisLabel}
        maxBarWidth={maxBarWidth}
        barRadius={barRadius}
        yTickCount={yTickCount}
        isAnimationActive={false}
      />
    </div>
  );
}
