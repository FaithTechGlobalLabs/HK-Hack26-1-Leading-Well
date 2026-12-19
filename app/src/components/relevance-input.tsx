"use client";

import { useState } from "react";

export function RelevanceInput({ name, defaultValue, label }: { name: string; defaultValue: number; label: string }) {
  const [value, setValue] = useState(defaultValue);
  return (
    <span className="inline-flex items-center gap-2">
      <input
        type="range"
        name={name}
        min={0.1}
        max={1}
        step={0.1}
        value={value}
        onChange={(e) => setValue(Number(e.target.value))}
        aria-label={label}
        aria-valuetext={value.toFixed(1)}
        className="h-6 w-20 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      />
      <output className="w-8 text-compact text-muted-foreground tabular-nums">{value.toFixed(1)}</output>
    </span>
  );
}
