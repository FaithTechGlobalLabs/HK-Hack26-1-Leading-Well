import { getTranslations } from "next-intl/server";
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
              className={`flex flex-col gap-2 rounded-[12px] p-4 ring-1 ${
                crisis ? "bg-crisis-wash ring-crisis/40" : "bg-paper-deep/60 ring-rule/70"
              }`}
              data-testid={`prayer-alert-item-${p.evidence.id}`}
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-body font-semibold text-ink">{t("prayerAlertTitle")}</span>
                {tier !== "none" && <SeverityBadge severity={tier} />}
                <span className="text-compact tabular-nums text-ink-soft">{p.evidence.occurredAt.slice(0, 10)}</span>
              </div>
              <p className="text-body text-ink">{p.displayName ?? tc("prayer.anonymousAuthor")}</p>
              <ReachOut action={reachOutAction.bind(null, p.evidence.id)} prayerId={p.evidence.id} />

            </li>
          );
        })}
      </ul>
    </section>
  );
}
