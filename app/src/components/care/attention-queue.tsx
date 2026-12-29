import Link from "next/link";
import { CalendarCheck, Users } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { SeverityBadge } from "@/components/care/severity-badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { signalLabelKey } from "@/lib/care/text";
import type { AttentionQueueItem, QueueReason } from "@/lib/care/triage";
import { cn } from "@/lib/utils";

export async function AttentionQueue({ items }: { items: readonly AttentionQueueItem[] }) {
  const t = await getTranslations("pastorCare");
  const format = await getFormatter();
  const fmtDate = (iso: string) => format.dateTime(new Date(iso), { day: "numeric", month: "short", year: "numeric" });
  const tc = await getTranslations("care");
  const reasonLabel = (reason: QueueReason) =>
    reason.kind === "signal" ? tc(signalLabelKey(reason.code)) : t(`queue.reasons.${reason.kind}`);

  return (
    <section aria-labelledby="attention-queue-heading" data-testid="attention-queue">
      <Card className="bg-gradient-to-br from-accent/60 via-card to-card">
        <CardHeader>
          <CardTitle as="h2" id="attention-queue-heading">
            {t("queue.title")}
          </CardTitle>
          <CardDescription>{t("queue.hint")}</CardDescription>
        </CardHeader>
        <CardContent>
          {items.length === 0 ? (
            <p data-testid="attention-empty" className="text-body text-ink-soft">
              {t("queue.empty")}
            </p>
          ) : (
            <ol data-testid="attention-queue-list" className="@container flex flex-col divide-y divide-rule text-body">
              {items.map((item) => {
                const itemTestId =
                  item.kind === "group" ? `attention-item-group-${item.groupId}` : `attention-item-follow-up-${item.id}`;
                const linkTestId =
                  item.kind === "group" ? `attention-link-group-${item.groupId}` : `attention-link-follow-up-${item.id}`;
                return (
                  <li
                    key={`${item.kind}:${item.id}`}
                    data-testid={itemTestId}
                    className="grid gap-3 rounded-[14px] py-3.5 transition-colors duration-150 first:pt-0 last:pb-0 hover:bg-card/70 @md:grid-cols-[auto_1fr_auto] @md:items-start"
                  >
                    <div className="flex items-center gap-2 pt-0.5">
                      <span
                        aria-hidden
                        className={`grid size-8 shrink-0 place-items-center rounded-[10px] ${
                          item.severity === "crisis"
                            ? "bg-crisis-wash text-destructive"
                            : item.severity === "ok"
                              ? "bg-steady-wash text-success"
                              : "bg-watch-wash text-warning"
                        }`}
                      >
                        {item.kind === "group" ? <Users className="size-4" /> : <CalendarCheck className="size-4" />}
                      </span>
                      <SeverityBadge severity={item.severity} />
                    </div>
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                      <p className="min-w-0 [overflow-wrap:anywhere] text-body font-medium text-ink">
                        {item.kind === "group" ? item.groupName : item.title}
                      </p>
                      {item.kind === "follow_up" && (
                        <p className="[overflow-wrap:anywhere] text-compact tabular-nums text-ink-soft">
                          {item.groupName} · {fmtDate(item.dueAt)}
                        </p>
                      )}
                      <p className="[overflow-wrap:anywhere] text-body text-ink-soft">{reasonLabel(item.reason)}</p>
                    </div>
                    <Link
                      href={`/pastor/care/${item.groupId}`}
                      className={cn(buttonVariants({ size: "sm", variant: "outline" }), "shrink-0")}
                      data-testid={linkTestId}
                    >
                      {t("openGroup")}
                    </Link>
                  </li>
                );
              })}
            </ol>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
