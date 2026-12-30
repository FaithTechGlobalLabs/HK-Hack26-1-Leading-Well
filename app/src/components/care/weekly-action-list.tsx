import Link from "next/link";
import { AlertTriangle, CalendarCheck, ChevronRight, Heart, MessageSquareText, ShieldAlert, TrendingDown, Users } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { outreachScriptKey, signalLabelKey } from "@/lib/care/text";
import type { WeeklyDigest, WeeklyDigestItem } from "@/lib/care/digest";
import { cn } from "@/lib/utils";
import { WeeklyItemActions, type WeeklyActionItem } from "./weekly-item-actions";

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

  const actionItem = (item: WeeklyDigestItem): WeeklyActionItem => {
    if (item.kind === "follow_up") {
      return { kind: "follow_up", id: item.id, outreachConfirmedAt: item.outreachConfirmedAt };
    }
    if (item.kind === "support_request") return { kind: "support_request", id: item.id };
    return { kind: "signal", code: item.code };
  };

  const iconFor = (item: WeeklyDigestItem) => {
    if (item.kind === "follow_up") return { Icon: CalendarCheck, tone: "bg-accent text-primary" };
    if (item.kind === "support_request") return { Icon: MessageSquareText, tone: "bg-watch-wash text-warning" };
    const tone = item.level === "crisis" ? "bg-crisis-wash text-destructive" : "bg-watch-wash text-warning";
    const code = item.code ?? "";
    if (code.includes("attendance")) return { Icon: TrendingDown, tone };
    if (code.includes("prayer")) return { Icon: Heart, tone };
    if (code.includes("follow")) return { Icon: CalendarCheck, tone };
    if (code.includes("contact") || code.includes("support")) return { Icon: MessageSquareText, tone };
    if (code.includes("capacity")) return { Icon: Users, tone };
    if (item.level === "crisis") return { Icon: ShieldAlert, tone };
    return { Icon: AlertTriangle, tone };
  };

  return (
    <section aria-labelledby={headingId} data-testid={`weekly-digest-${groupId}`} className="flex flex-col gap-2">
      <h3 id={headingId} className="font-display text-title font-semibold leading-tight text-ink">
        {t("weeklyTitle")}
      </h3>
      {digest.items.length === 0 ? (
        <p data-testid={`weekly-empty-${groupId}`} className="text-body text-ink-soft">
          {t("weeklyEmpty")}
        </p>
      ) : (
        <>
          <p data-testid={`weekly-range-${groupId}`} className="text-compact text-ink-soft">
            {t("weeklyRange", {
              start: date(digest.weekStart),
              end: date(new Date(Date.parse(digest.weekEnd) - 1).toISOString()),
            })}
          </p>
          <ul data-testid={`weekly-list-${groupId}`} className="-mx-2 flex flex-col">
            {digest.items.map((item) => {
              const meta = metaText(item);
              const { Icon, tone } = iconFor(item);
              const action = actionItem(item);
              return (
                <li
                  key={testId(item)}
                  data-testid={testId(item)}
                  className="flex items-start gap-2.5 rounded-[10px] px-2 py-2.5 transition-colors duration-150 hover:bg-paper-deep/70"
                >
                  <span aria-hidden className={`grid size-8 shrink-0 place-items-center rounded-[8px] ${tone}`}>
                    <Icon className="size-4" />
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p
                          className={cn(
                            "[overflow-wrap:anywhere] text-body text-ink",
                            item.kind === "signal" && item.level === "crisis" && "font-medium text-destructive",
                          )}
                        >
                          {primaryText(item)}
                        </p>
                        {meta && <p className="mt-0.5 text-compact text-ink-soft">{meta}</p>}
                      </div>
                      <Link
                        href={`/leader/care/${groupId}`}
                        className="inline-flex min-h-6 shrink-0 items-center gap-0.5 rounded-[6px] text-compact text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                      >
                        {t("weeklyOpen")}
                        <ChevronRight className="size-4" aria-hidden />
                      </Link>
                    </div>
                    <WeeklyItemActions groupId={groupId} item={action} script={t(outreachScriptKey(action))} />
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
