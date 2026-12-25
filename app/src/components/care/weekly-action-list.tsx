import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";
import { CopyDigestButton } from "@/components/care/copy-digest-button";
import type { WeeklyDigest, WeeklyDigestItem } from "@/lib/care/digest";
import { formatWeeklyDigestText } from "@/lib/care/digest-text";

function itemKey(item: WeeklyDigestItem): string {
  if (item.kind === "follow_up") return `follow-up-${item.id}`;
  if (item.kind === "support_request") return `support-${item.id}`;
  return `signal-${item.code}`;
}

function itemTestId(item: WeeklyDigestItem): string {
  if (item.kind === "follow_up") return `weekly-item-follow-up-${item.id}`;
  if (item.kind === "support_request") return `weekly-item-support-${item.id}`;
  return `weekly-item-signal-${item.code}`;
}

export async function WeeklyActionList({
  groupId,
  groupName,
  digest,
}: {
  groupId: string;
  groupName: string;
  digest: WeeklyDigest;
}) {
  const t = await getTranslations("leader");
  const tHub = await getTranslations("leaderHub");
  const tCare = await getTranslations("care");
  const format = await getFormatter();
  const formatDate = (iso: string) => format.dateTime(new Date(iso), { dateStyle: "medium" });
  const hasItems = digest.items.length > 0;
  const copyText = hasItems ? formatWeeklyDigestText({ groupName, digest }) : "";

  return (
    <section
      data-testid={`weekly-digest-${groupId}`}
      aria-labelledby={`weekly-heading-${groupId}`}
      className="flex flex-col gap-2"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 id={`weekly-heading-${groupId}`} className="text-body font-medium">
          {t("weeklyTitle")}
        </h3>
        {hasItems && (
          <div className="flex min-w-0 flex-wrap items-center justify-end gap-x-3 gap-y-2">
            <p data-testid={`weekly-range-${groupId}`} className="text-compact text-muted-foreground">
              {t("weeklyRange", {
                start: formatDate(digest.weekStart),
                end: format.dateTime(new Date(Date.parse(digest.weekEnd) - 1), { dateStyle: "medium" }),
              })}
            </p>
            <CopyDigestButton groupId={groupId} text={copyText} />
          </div>
        )}
      </div>
      {hasItems ? (
        <ul data-testid={`weekly-list-${groupId}`} className="flex flex-col gap-2">
          {digest.items.map((item) => (
            <li
              key={itemKey(item)}
              data-testid={itemTestId(item)}
              className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1"
            >
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <p
                  className={
                    item.kind === "signal" && item.level === "crisis"
                      ? "text-body font-medium break-words text-destructive"
                      : "text-body font-medium break-words"
                  }
                >
                  {item.kind === "follow_up"
                    ? item.title
                    : item.kind === "support_request"
                      ? (item.body ?? tCare("kinds.support_request"))
                      : tCare(`signals.${item.code}`)}
                </p>
                {item.kind === "follow_up" && (
                  <p className="text-compact text-muted-foreground">
                    <span className="font-medium text-foreground">
                      {item.status === "contacted" ? tHub("contacted") : tHub("open")}
                    </span>
                    {" · "}
                    <span>{t("weeklyDue", { date: formatDate(item.dueAt) })}</span>
                  </p>
                )}
                {item.kind === "support_request" && (
                  <p className="text-compact text-muted-foreground">
                    <span>{tCare("kinds.support_request")}</span>
                    {" · "}
                    <span>{formatDate(item.occurredAt)}</span>
                  </p>
                )}
              </div>
              <Link
                href={`/leader/care/${groupId}`}
                className="inline-flex min-h-6 items-center text-body font-medium text-primary underline underline-offset-4"
              >
                {t("weeklyOpen")}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p data-testid={`weekly-empty-${groupId}`} className="text-body text-muted-foreground">
          {t("weeklyEmpty")}
        </p>
      )}
    </section>
  );
}
