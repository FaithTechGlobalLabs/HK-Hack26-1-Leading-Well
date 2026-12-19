import { getTranslations } from "next-intl/server";
import { Badge } from "@/components/ui/badge";
import type { Severity } from "@/lib/care/types";

const VARIANTS = {
  ok: "success",
  watch: "warning",
  concern: "warning",
  crisis: "destructive",
} as const;

export async function SeverityBadge({ severity, className }: { severity: Severity; className?: string }) {
  const t = await getTranslations("care");
  return (
    <Badge
      variant={VARIANTS[severity]}
      className={`${severity === "concern" ? "border-warning bg-warning/40" : ""} ${className ?? ""}`}
      data-testid="severity-badge"
    >
      {t(`severity.${severity}`)}
    </Badge>
  );
}
