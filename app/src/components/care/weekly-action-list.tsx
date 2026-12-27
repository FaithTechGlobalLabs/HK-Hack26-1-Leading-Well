import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";
import { signalLabelKey } from "@/lib/care/text";
import type { WeeklyDigest, WeeklyDigestItem } from "@/lib/care/digest";
import { cn } from "@/lib/utils";

export async function WeeklyActionList({ groupId, digest }: { groupId: string; digest: WeeklyDigest }) {
  const t = await getTranslations("leader");
  const tCare = await getTranslations("care");
  const tHub = await getTranslations("leaderHub");
  const format = await getFormatter();
  const headingId = `weekly-heading-${groupId}`;
  const date = (iso: string) => format.dateTime(new Date(iso), { dateStyle: "medium" });

  const primaryText = (item: WeeklyDigestItem) => {
    if (item.kind === "follow_up") return item.title;
    if (item.kind === "support_request") return item.body || tCare("kinds.support_request");
    return tCare(signalLabelKey(item.code));
  };

  const metaText = (item: WeeklyDigestItem) => {
    if (item.kind === "follow_up") {
      const status = item.status === "open" ? tHub("open") : tHub("contacted");
      return `${status} · ${t("weeklyDue", { date: date(item.dueAt) })}`;
    }
    if (item.kind === "support_request") return date(item.occurredAt);
    return null;
  };

  const testId = (item: WeeklyDigestItem) => {
    if (item.kind === "follow_up") return `weekly-item-follow-up-${item.id}`;
    if (item.kind === "support_request") return `weekly-item-support-${item.id}`;
    return `weekly-item-signal-${item.code}`;
  };

  return (
    <section aria-labelledby={headingId} data-testid={`weekly-digest-${groupId}`} className="flex flex-col gap-2">
      <h3 id={headingId} className="text-title font-semibold leading-tight">
        {t("weeklyTitle")}
      </h3>
      {digest.items.length === 0 ? (
        <p data-testid={`weekly-empty-${groupId}`} className="text-body text-muted-foreground">
          {t("weeklyEmpty")}
        </p>
      ) : (
        <>
          <p data-testid={`weekly-range-${groupId}`} className="text-compact text-muted-foreground">
            {t("weeklyRange", {
              start: date(digest.weekStart),
              end: date(new Date(Date.parse(digest.weekEnd) - 1).toISOString()),
            })}
          </p>
          <ul data-testid={`weekly-list-${groupId}`} className="flex flex-col divide-y">
            {digest.items.map((item) => {
              const meta = metaText(item);
              return (
                <li
                  key={testId(item)}
                  data-testid={testId(item)}
                  className="flex flex-wrap items-start justify-between gap-2 py-3 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0 flex-1">
                    <p
                      className={cn(
                        "break-words text-body",
                        item.kind === "signal" && item.level === "crisis" && "text-destructive",
                      )}
                    >
                      {primaryText(item)}
                    </p>
                    {meta && <p className="text-compact text-muted-foreground">{meta}</p>}
                  </div>
                  <Link
                    href={`/leader/care/${groupId}`}
                    className="inline-flex min-h-6 shrink-0 items-center text-compact font-medium text-primary underline underline-offset-4"
                  >
                    {t("weeklyOpen")}
                  </Link>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
