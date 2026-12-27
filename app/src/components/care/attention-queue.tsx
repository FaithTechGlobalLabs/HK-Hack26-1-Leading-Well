import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { SeverityBadge } from "@/components/care/severity-badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { signalLabelKey } from "@/lib/care/text";
import type { AttentionQueueItem, QueueReason } from "@/lib/care/triage";
import { cn } from "@/lib/utils";

export async function AttentionQueue({ items }: { items: readonly AttentionQueueItem[] }) {
  const t = await getTranslations("pastorCare");
  const tc = await getTranslations("care");
  const reasonLabel = (reason: QueueReason) =>
    reason.kind === "signal" ? tc(signalLabelKey(reason.code)) : t(`queue.reasons.${reason.kind}`);

  return (
    <section aria-labelledby="attention-queue-heading" data-testid="attention-queue">
      <Card>
        <CardHeader>
          <CardTitle as="h2" id="attention-queue-heading">
            {t("queue.title")}
          </CardTitle>
          <CardDescription>{t("queue.hint")}</CardDescription>
        </CardHeader>
        <CardContent>
          {items.length === 0 ? (
            <p data-testid="attention-empty" className="text-body text-muted-foreground">
              {t("queue.empty")}
            </p>
          ) : (
            <ol data-testid="attention-queue-list" className="flex flex-col divide-y text-body">
              {items.map((item) => {
                const itemTestId =
                  item.kind === "group" ? `attention-item-group-${item.groupId}` : `attention-item-follow-up-${item.id}`;
                const linkTestId =
                  item.kind === "group" ? `attention-link-group-${item.groupId}` : `attention-link-follow-up-${item.id}`;
                return (
                  <li
                    key={`${item.kind}:${item.id}`}
                    data-testid={itemTestId}
                    className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between"
                  >
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <SeverityBadge severity={item.severity} />
                        <p className="min-w-0 break-words text-body font-medium">
                          {item.kind === "group" ? item.groupName : item.title}
                        </p>
                      </div>
                      {item.kind === "follow_up" && (
                        <p className="break-words text-compact text-muted-foreground">
                          {item.groupName} · {item.dueAt.slice(0, 10)}
                        </p>
                      )}
                      <p className="break-words text-body text-muted-foreground">{reasonLabel(item.reason)}</p>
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
