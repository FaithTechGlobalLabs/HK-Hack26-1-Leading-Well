import { cn } from "@/lib/utils";

/** Horizontal bar used for need charts and score breakdowns (CSS only). */
export function Bar({ value, className, tone = "primary", label }: { value: number; className?: string; tone?: "primary" | "warning" | "success" | "muted"; label?: string }) {
  const clamped = Math.min(1, Math.max(0, value));
  const pct = Math.round(clamped * 100);
  const color = { primary: "bg-primary", warning: "bg-warning", success: "bg-success", muted: "bg-muted-foreground" }[tone];
  return (
    <div className={cn("h-2.5 w-full overflow-hidden rounded-full bg-muted", className)} role="meter" aria-label={label} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
      <div
        className={cn("h-full w-full origin-left rounded-full transition-transform duration-500 ease-[cubic-bezier(.2,.7,.2,1)]", color)}
        style={{ transform: `scaleX(${clamped})` }}
      />
    </div>
  );
}
