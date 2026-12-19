import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ConsentGate } from "@/components/pilot/consent-gate";
import { LeaderSurveyForm, type SurveySubmitInput } from "@/components/pilot/leader-survey-form";
import { getRepo } from "@/lib/data";
import { PILOT_CONSENT_VERSION } from "@/lib/pilot/consent";
import {
  cycleKeyFrom,
  isPhaseOpen,
  phaseFor,
  scrubSurveyComment,
  timingFromChurch,
  validateLeaderSurveyAnswers,
  type SurveyPhase,
} from "@/lib/pilot/survey";
import { requireRole } from "@/lib/supabase/guards";

export default async function PilotSurveyPage({ searchParams }: { searchParams?: Promise<{ phase?: string }> }) {
  const repo = getRepo();
  const user = await requireRole("leader", repo);
  const staffConsent = repo.getStaffConsent ? await repo.getStaffConsent(user, PILOT_CONSENT_VERSION) : true;
  if (!staffConsent) return <ConsentGate />;
  const t = await getTranslations("pilot");
  const church = await repo.getChurch(user.church_id);
  const timing = timingFromChurch(church);
  const now = new Date().toISOString();
  const currentPhase = phaseFor(timing, now);
  if (!currentPhase || !church?.pilot_started_at) {
    return (
      <div className="mx-auto flex max-w-2xl flex-col gap-3 px-4 py-10" data-testid="survey-not-active">
        <h1 className="text-heading font-bold">{t("surveyTitle")}</h1>
        <p className="text-body text-muted-foreground">{t("surveyNotActive")}</p>
        <Link href="/leader" className="inline-flex min-h-6 items-center text-body underline">
          ← {t("backToLeader")}
        </Link>
      </div>
    );
  }
  const requested: SurveyPhase = (await searchParams)?.phase === "after" ? "after" : currentPhase;
  if (!isPhaseOpen(requested, timing, now)) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-10" data-testid="survey-locked">
        <h1 className="text-heading font-bold">{t("surveyTitle")}</h1>
        <p className="mt-2 text-body text-muted-foreground">{t("surveyLocked")}</p>
        <Link href="/leader" className="inline-flex min-h-6 items-center text-body underline">
          ← {t("backToLeader")}
        </Link>
      </div>
    );
  }
  const groups = await repo.listGroups(user);
  const group = groups.find((g) => g.leader_id === user.id) ?? groups[0];
  if (!group) {
    return (
      <div className="mx-auto flex max-w-2xl flex-col gap-3 px-4 py-10" data-testid="survey-not-active">
        <h1 className="text-heading font-bold">{t("surveyTitle")}</h1>
        <p className="text-body text-muted-foreground">{t("surveyNotActive")}</p>
        <Link href="/leader" className="inline-flex min-h-6 items-center text-body underline">
          ← {t("backToLeader")}
        </Link>
      </div>
    );
  }
  const cycleKey = cycleKeyFrom(church.pilot_started_at);
  const existing = repo.getLeaderSurvey ? await repo.getLeaderSurvey(user.id, requested, cycleKey) : null;

  async function submitSurvey(input: SurveySubmitInput): Promise<{ ok: boolean; error?: string }> {
    "use server";
    try {
    const r = getRepo();
    const u = await r.getCurrentUser();
    if (!u || u.role !== "leader") return { ok: false, error: "unauthorized" };
    const c = await r.getChurch(u.church_id);
    const tnow = new Date().toISOString();
    const phase: SurveyPhase = input.phase === "after" ? "after" : "before";
    if (!c?.pilot_started_at || !isPhaseOpen(phase, timingFromChurch(c), tnow)) return { ok: false, error: "locked" };
    const validated = validateLeaderSurveyAnswers(input.answers);
    if (!validated.ok) return { ok: false, error: validated.error };
    const gs = await r.listGroups(u);
    const g = gs.find((x) => x.leader_id === u.id) ?? gs[0];
    if (!g || !r.upsertLeaderSurvey) return { ok: false, error: "invalid" };
    await r.upsertLeaderSurvey({
      churchId: u.church_id,
      groupId: g.id,
      leaderId: u.id,
      phase,
      cycleKey: cycleKeyFrom(c.pilot_started_at),
      answers: validated.answers,
      comment: scrubSurveyComment(input.comment),
    });
    return { ok: true };
    } catch {
      return { ok: false, error: "retry" };
    }
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4 px-4 py-10">
      <div>
        <h1 className="text-heading font-bold">{t("surveyTitle")}</h1>
        <p className="mt-1 text-body text-muted-foreground">{t(requested === "before" ? "surveyBeforeHint" : "surveyAfterHint")}</p>
      </div>
      <LeaderSurveyForm
        phase={requested}
        initialAnswers={existing?.answers ?? null}
        initialComment={existing?.comment ?? ""}
        submitAction={submitSurvey}
      />
    </div>
  );
}
