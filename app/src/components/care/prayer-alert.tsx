import { getFormatter, getTranslations } from "next-intl/server";
import { ReachOut } from "./reach-out";
import { SeverityBadge } from "./severity-badge";
import type { ActionState } from "./action-form";
import type { ProjectedEvidence } from "@/lib/care/privacy";
import { prayerSeverityOf } from "@/lib/care/types";

export async function PrayerAlerts({
  alerts,
  reachOutAction,
}: {
  alerts: ProjectedEvidence[];
  reachOutAction: (prayerId: string, prev: ActionState, form: FormData) => Promise<ActionState>;
}) {
  if (!alerts.length) return null;
  const tc = await getTranslations("care");
  const t = await getTranslations("leaderHub");
  const format = await getFormatter();
  const fmtDate = (iso: string) => format.dateTime(new Date(iso), { day: "numeric", month: "short", year: "numeric" });
  return (
    <section aria-labelledby="prayer-alerts-heading" className="flex flex-col gap-3" data-testid="prayer-alert">
      <div>
        <h2 id="prayer-alerts-heading" className="font-display text-heading font-semibold text-ink">
          {t("prayerAlertsTitle")}
        </h2>
        <p className="mt-1 text-body text-ink-soft">{t("prayerAlertsHint")}</p>
      </div>
      <ul className="flex flex-col gap-3">
        {alerts.map((p) => {
          if (p.evidence.kind !== "prayer") return null;
          const tier = prayerSeverityOf(p.evidence);
          const crisis = tier === "crisis";
          return (
            <li
              key={p.evidence.id}
              className={`flex flex-col gap-3 rounded-[10px] p-3.5 ring-1 sm:flex-row sm:items-center sm:justify-between ${
                crisis ? "bg-crisis-wash ring-crisis/25" : "bg-paper-deep/70 ring-rule/70"
              }`}
              data-testid={`prayer-alert-item-${p.evidence.id}`}
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  {tier !== "none" && <SeverityBadge severity={tier} />}
                  <span className="text-body font-semibold text-ink">{t("prayerAlertTitle")}</span>
                  <span className="text-compact tabular-nums text-ink-soft">{fmtDate(p.evidence.occurredAt)}</span>
                </div>
                <p className="mt-0.5 text-body text-ink">{p.displayName ?? tc("prayer.anonymousAuthor")}</p>
              </div>
              <ReachOut action={reachOutAction.bind(null, p.evidence.id)} prayerId={p.evidence.id} />
            </li>
          );
        })}
      </ul>
    </section>
  );
}
